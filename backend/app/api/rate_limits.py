import logging
from collections import OrderedDict
from math import ceil
from time import monotonic

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send


logger = logging.getLogger('uvicorn.error.api')
POST_LIMITS = {
    '/api/molecules/properties': 120,
    '/api/molecules/iupac-name': 30,
    '/api/molecules/highlight': 120,
    '/api/molecules/atom-mapping': 60,
    '/api/molecules/coordination-geometry': 30,
    '/api/molecules/inorganic-structure': 30,
    '/api/molecules/quantum': 10,
    '/api/molecules/quantum/eligibility': 120,
    '/api/reactions/validate': 60,
    '/api/reactions/preview': 60,
    '/api/reactions/apply': 30,
    '/api/reactions/similar': 60,
}


class ApiRateLimits:
    WINDOW = 60
    MAX_WINDOWS = 4096
    READ_LIMIT = 240
    DEFAULT_POST_LIMIT = 30

    def __init__(self, app: ASGIApp):
        self.app = app
        self._windows: OrderedDict[tuple[str, str], tuple[float, int]] = OrderedDict()

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope['type'] != 'http':
            await self.app(scope, receive, send)
            return
        path = scope['path']
        method = scope['method']
        if (not path.startswith('/api/') or path.endswith('/') or path == '/api/health'
                or method not in ('GET', 'HEAD', 'POST')):
            await self.app(scope, receive, send)
            return

        if method == 'POST':
            bucket = path if path in POST_LIMITS else 'other_api_posts'
            limit = POST_LIMITS.get(path, self.DEFAULT_POST_LIMIT)
        else:
            bucket, limit = 'api_reads', self.READ_LIMIT

        client = scope.get('client')
        retry_after = self._check((client[0] if client else 'unknown', bucket), limit)
        if retry_after is not None:
            logger.info('api_response method=%s route=%s status=429 reason=rate_limit', method, bucket)
            response = JSONResponse(
                {'detail': 'Too many requests. Try again shortly.'},
                status_code=429,
                headers={'Retry-After': str(retry_after)},
            )
            await response(scope, receive, send)
            return

        async def log_response(message: Message) -> None:
            if message['type'] == 'http.response.start' and message['status'] in (429, 503):
                route = getattr(scope.get('route'), 'path', None)
                if route is None:
                    route = bucket
                elif not route.startswith('/api/'):
                    route = '/api' + route
                logger.info('api_response method=%s route=%s status=%d', method, route, message['status'])
            await send(message)

        await self.app(scope, receive, log_response)

    def _check(self, key: tuple[str, str], limit: int) -> int | None:
        now = monotonic()
        while self._windows:
            expires, _ = next(iter(self._windows.values()))
            if now < expires:
                break
            self._windows.popitem(last=False)

        window = self._windows.get(key)
        if window is None:
            if len(self._windows) >= self.MAX_WINDOWS:
                expires, _ = next(iter(self._windows.values()))
                return ceil(expires - now)
            self._windows[key] = (now + self.WINDOW, 1)
            return None

        expires, count = window
        if count >= limit:
            return ceil(expires - now)
        self._windows[key] = (expires, count + 1)
        return None
