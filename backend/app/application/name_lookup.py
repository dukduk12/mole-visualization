import asyncio
from collections import OrderedDict, deque
from time import monotonic

from app.domain.models import NameLookupPort


class LookupLimitExceeded(Exception):
    def __init__(self, retry_after: int):
        self.retry_after = retry_after


class CachedNameLookup:
    CACHE_SIZE = 2048
    FOUND_TTL = 24 * 60 * 60
    MISSING_TTL = 10 * 60
    CALLS_PER_SECOND = 4
    MAX_CONCURRENT_CALLS = 4

    def __init__(self, upstream: NameLookupPort):
        self._upstream = upstream
        self._cache: OrderedDict[str, tuple[float, dict | None]] = OrderedDict()
        self._in_flight: dict[str, asyncio.Task[dict | None]] = {}
        self._started: deque[float] = deque()

    async def iupac_name(self, smiles: str) -> dict | None:
        now = monotonic()
        cached = self._cache.get(smiles)
        if cached is not None:
            expires, result = cached
            if now < expires:
                self._cache.move_to_end(smiles)
                return result
            del self._cache[smiles]

        task = self._in_flight.get(smiles)
        if task is None:
            while self._started and now - self._started[0] >= 1:
                self._started.popleft()
            if len(self._in_flight) >= self.MAX_CONCURRENT_CALLS:
                raise LookupLimitExceeded(1)
            if len(self._started) >= self.CALLS_PER_SECOND:
                raise LookupLimitExceeded(1)
            self._started.append(now)
            task = asyncio.create_task(self._fetch(smiles))
            self._in_flight[smiles] = task
            task.add_done_callback(self._observe_error)

        # A cancelled caller must leave the lookup running for other callers.
        return await asyncio.shield(task)

    async def _fetch(self, smiles: str) -> dict | None:
        try:
            result = await asyncio.to_thread(self._upstream.iupac_name, smiles)
            ttl = self.MISSING_TTL if result is None else self.FOUND_TTL
            self._cache[smiles] = (monotonic() + ttl, result)
            if len(self._cache) > self.CACHE_SIZE:
                self._cache.popitem(last=False)
            return result
        finally:
            del self._in_flight[smiles]

    @staticmethod
    def _observe_error(task: asyncio.Task[dict | None]) -> None:
        # Every caller may have disconnected before the shared lookup failed.
        if not task.cancelled():
            task.exception()
