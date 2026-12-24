"""Draw the reaction library as a functional-group map.

Each functional group is a node, grouped into columns by family, and each
library rule is an arrow from the group it starts at to the group it gives.
Rules joining the same pair of groups share one arrow, so a thicker arrow
means more ways to make that conversion. The map is a plain SVG so it can be
opened, printed or downloaded without the app.
"""
from html import escape

CATEGORY_COLORS = {
    'Hydrolysis': '#2563eb',
    'Oxidation': '#dc2626',
    'Reduction': '#16a34a',
    'Substitution': '#9333ea',
    'Addition & elimination': '#ea580c',
    'Condensation & rearrangement': '#0891b2',
}
FAMILY_FILLS = ['#f1f5f9', '#fef3c7', '#fee2e2', '#ede9fe', '#dbeafe', '#dcfce7', '#fef9c3', '#e0e7ff']
CORE_ELEMENTS = ('make_bond', 'break_bond', 'add_proton', 'take_proton')

COLUMN, NODE_W, NODE_H, ROW, TOP, LEFT = 214, 166, 30, 42, 138, 36


def build_map(families, groups, rules) -> dict:
    """Lay the groups out in columns and bundle the rules into arrows.

    The SVG drawing and the interactive map in the browser both read this, so
    a node can never sit in one place on the picture and another in the app.
    """
    columns = {family['id']: index for index, family in enumerate(families)}
    rows: dict[str, int] = {}
    position: dict[str, tuple[float, float]] = {}
    for group in groups:
        column = columns[group.family]
        row = rows.get(group.family, 0)
        rows[group.family] = row + 1
        position[group.id] = (LEFT + column * COLUMN, TOP + row * ROW)

    pairs: dict[tuple[str, str], list] = {}
    for rule in rules:
        pairs.setdefault((rule.from_group, rule.to_group), []).append(rule)
    outgoing: dict[str, int] = {}
    for rule in rules:
        outgoing[rule.from_group] = outgoing.get(rule.from_group, 0) + 1

    nodes = [{'id': group.id, 'label': group.label, 'family': group.family,
              'x': position[group.id][0], 'y': position[group.id][1],
              'out': outgoing.get(group.id, 0),
              'fill': FAMILY_FILLS[columns[group.family] % len(FAMILY_FILLS)]} for group in groups]
    edges = []
    for (start, end), bundle in pairs.items():
        edges.append({'from': start, 'to': end, 'path': _path(position, start, end),
                      'color': CATEGORY_COLORS.get(bundle[0].category, '#64748b'),
                      'category': bundle[0].category,
                      'width': round(min(1 + 0.7 * (len(bundle) - 1), 5), 1),
                      'rules': [{'id': rule.id, 'name': rule.name, 'category': rule.category,
                                 'conditions': rule.conditions, 'mechanism_class': rule.mechanism_class}
                                for rule in bundle]})
    return {'nodes': nodes, 'edges': edges, 'columns': [f['title'] for f in families],
            'column_x': [LEFT + index * COLUMN for index in range(len(families))],
            'node_width': NODE_W, 'node_height': NODE_H,
            'width': LEFT * 2 + COLUMN * (len(families) - 1) + NODE_W,
            'height': TOP + max(rows.values()) * ROW,
            'label_y': TOP - 16,
            'categories': [{'name': name, 'color': color} for name, color in CATEGORY_COLORS.items()]}


def render_reaction_map(families, groups, rules, elements, source: str) -> str:
    columns = {family['id']: index for index, family in enumerate(families)}
    rows: dict[str, int] = {}
    position: dict[str, tuple[float, float]] = {}
    for group in groups:
        column = columns[group.family]
        row = rows.get(group.family, 0)
        rows[group.family] = row + 1
        position[group.id] = (LEFT + column * COLUMN, TOP + row * ROW)

    pairs: dict[tuple[str, str], list] = {}
    for rule in rules:
        pairs.setdefault((rule.from_group, rule.to_group), []).append(rule)
    outgoing: dict[str, int] = {}
    for rule in rules:
        outgoing[rule.from_group] = outgoing.get(rule.from_group, 0) + 1

    width = LEFT * 2 + COLUMN * (len(families) - 1) + NODE_W
    map_bottom = TOP + max(rows.values()) * ROW
    core = [element for element in elements if element.id in CORE_ELEMENTS]
    other = [element for element in elements if element.id not in CORE_ELEMENTS]
    legend_top = map_bottom + 40
    height = legend_top + 150 + 22 * ((len(other) + 1) // 2) + 60

    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
           f'viewBox="0 0 {width} {height}" font-family="Inter, Segoe UI, Arial, sans-serif" class="map">',
           '<style>'
           '.edge{fill:none;stroke-opacity:.32;transition:stroke-opacity .15s}'
           '.map:hover .edge{stroke-opacity:.07}'
           '.map .src:hover .edge,.map .edge:hover{stroke-opacity:.95}'
           '.node rect{stroke:#94a3b8;stroke-width:1}'
           '.src:hover .node rect{stroke:#0f172a;stroke-width:2}'
           '.label{font-size:12px;fill:#0f172a}.badge{font-size:10px;fill:#475569}'
           '.title{font-size:22px;font-weight:700;fill:#0f172a}.sub{font-size:12px;fill:#475569}'
           '.family{font-size:12px;font-weight:700;fill:#334155;letter-spacing:.04em}'
           '.h{font-size:14px;font-weight:700;fill:#0f172a}.t{font-size:12px;fill:#334155}.s{font-size:11px;fill:#64748b}'
           '</style>',
           f'<rect width="{width}" height="{height}" fill="#ffffff"/>']
    for category, color in CATEGORY_COLORS.items():
        key = _slug(category)
        out.append(f'<defs><marker id="arrow-{key}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" '
                   f'markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{color}"/>'
                   '</marker></defs>')

    out.append('<text x="36" y="44" class="title">Mole Studio reaction map</text>')
    out.append(f'<text x="36" y="66" class="sub">{len(rules)} rules between {len(groups)} functional groups. '
               'Each arrow runs from the group a rule starts at to the group it gives; thicker arrows bundle '
               'several rules. Hover a group to see what it turns into.</text>')
    for index, family in enumerate(families):
        x = LEFT + index * COLUMN
        out.append(f'<text x="{x}" y="{TOP - 16}" class="family">{escape(family["title"].upper())}</text>')

    for group in groups:
        x, y = position[group.id]
        fill = FAMILY_FILLS[columns[group.family] % len(FAMILY_FILLS)]
        out.append(f'<g class="src" data-group="{group.id}">')
        for (start, end), bundle in pairs.items():
            if start == group.id:
                out.append(_edge(position, start, end, bundle))
        count = outgoing.get(group.id, 0)
        out.append(f'<g class="node"><rect x="{x}" y="{y}" width="{NODE_W}" height="{NODE_H}" rx="6" fill="{fill}"/>'
                   f'<text x="{x + 10}" y="{y + 19}" class="label">{escape(group.label)}</text>'
                   + (f'<text x="{x + NODE_W - 8}" y="{y + 19}" class="badge" text-anchor="end">{count}</text>'
                      if count else '')
                   + f'<title>{escape(group.label)}: {count} rule(s) start here</title></g></g>')

    y = legend_top
    out.append(f'<text x="36" y="{y}" class="h">Categories</text>')
    for index, (category, color) in enumerate(CATEGORY_COLORS.items()):
        x = 36 + index * 230
        out.append(f'<line x1="{x}" y1="{y + 22}" x2="{x + 34}" y2="{y + 22}" stroke="{color}" stroke-width="3"/>'
                   f'<text x="{x + 42}" y="{y + 26}" class="t">{escape(category)}</text>')

    y += 60
    out.append(f'<text x="36" y="{y}" class="h">The four common mechanism steps</text>')
    out.append(f'<text x="330" y="{y}" class="s">Almost every mechanism in the library is a sequence of these.</text>')
    for index, element in enumerate(core):
        x = 36 + index * 430
        out.append(f'<text x="{x}" y="{y + 24}" class="t" font-weight="700">{index + 1}. {escape(element.title)}</text>')
        for line_no, line in enumerate(_wrap(element.summary, 70)):
            out.append(f'<text x="{x}" y="{y + 42 + line_no * 15}" class="s">{escape(line)}</text>')

    y += 100
    out.append(f'<text x="36" y="{y}" class="h">Less common steps</text>')
    for index, element in enumerate(other):
        x = 36 + (index % 2) * 840
        row_y = y + 22 + (index // 2) * 22
        out.append(f'<text x="{x}" y="{row_y}" class="t"><tspan font-weight="700">{escape(element.title)}</tspan>'
                   f'<tspan class="s"> - {escape(element.use_when)}</tspan></text>')
    out.append(f'<text x="36" y="{height - 22}" class="s">{escape(source)}</text>')
    out.append('</svg>')
    return '\n'.join(out)


def _edge(position, start: str, end: str, bundle) -> str:
    color = CATEGORY_COLORS.get(bundle[0].category, '#64748b')
    key = _slug(bundle[0].category)
    path = _path(position, start, end)
    width = min(1 + 0.7 * (len(bundle) - 1), 5)
    names = '; '.join(rule.name for rule in bundle)
    return (f'<path class="edge" d="{path}" stroke="{color}" stroke-width="{width:.1f}" '
            f'marker-end="url(#arrow-{key})"><title>{escape(names)}</title></path>')


def _path(position, start: str, end: str) -> str:
    """Curve from one node to another, bending clear of the column between them."""
    sx, sy = position[start]
    ex, ey = position[end]
    sy += NODE_H / 2
    ey += NODE_H / 2
    if start == end:
        x = sx + NODE_W
        path = f'M{x},{sy - 6} C{x + 34},{sy - 26} {x + 34},{sy + 26} {x},{sy + 6}'
    elif ex > sx:
        x1, x2 = sx + NODE_W, ex
        bend = (x2 - x1) * 0.45
        path = f'M{x1},{sy} C{x1 + bend},{sy} {x2 - bend},{ey} {x2 - 2},{ey}'
    elif ex < sx:
        x1, x2 = sx, ex + NODE_W
        bend = (x1 - x2) * 0.45
        path = f'M{x1},{sy} C{x1 - bend},{sy} {x2 + bend},{ey} {x2 + 2},{ey}'
    else:
        x = sx + NODE_W
        bulge = 28 + abs(ey - sy) * 0.18
        path = f'M{x},{sy} C{x + bulge},{sy} {x + bulge},{ey} {x + 2},{ey}'
    return path


def _slug(text: str) -> str:
    return ''.join(ch if ch.isalnum() else '-' for ch in text.lower())


def _wrap(text: str, limit: int) -> list[str]:
    lines, line = [], ''
    for word in text.split():
        if line and len(line) + 1 + len(word) > limit:
            lines.append(line)
            line = word
        else:
            line = f'{line} {word}'.strip()
    return lines + ([line] if line else [])
