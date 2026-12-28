"""Typesetting of the Chinese pages.

The Chinese pages are put together from translated fragments of the English ones, so they
inherit English spaces and have no word spaces to break headings at. This module repairs that.
"""

import re

HAN = '\u3400-\u9fff'
MARKS = '，。、；：？！）》'                       # full-width marks carry their own space
INLINE = r'(?:</?(?:a|b|cite|em|i|span|strong|time)\b[^<>]*>)*'
BREAK = '¦'                                       # in a translated heading: a good place to break the line
HEADINGS = {'h1', 'h2', 'h3', 'cite', 'p'}           # p for the large opening line of the home page

_AFTER_MARK = re.compile(rf'(?<=[（《{MARKS}])({INLINE})[ \t\u00a0]+({INLINE})(?=\S)')
_BEFORE_MARK = re.compile(rf'(?<=\S)({INLINE})[ \t\u00a0]+({INLINE})(?=[{MARKS}])')
_BETWEEN_HAN = re.compile(rf'(?<=[{HAN}])({INLINE})[ \t\u00a0]+({INLINE})(?=[{HAN}])')
_LATIN_LINK = re.compile(rf'(?<=[A-Za-z0-9])(</a>)(?=[{HAN}])')
_NUMBER = re.compile(rf'(?<=\d) (?=[{HAN}])|(?<=第) (?=\d)')
_END = rf'[{HAN}\d，、 \u00a0]{{3}}[{HAN}]'
_LAST_WORDS = re.compile(rf'({_END}[。？！]?)(?=\s*</(?:p|dd)>)')
_LAST_LINK = re.compile(rf'({_END})(?=(?:</(?:a|cite|em|strong)>){{1,2}}[。？！]?\s*</(?:p|dd)>)')
_LABEL = re.compile(r'<(figcaption|div)\b[^<>]*\bwall-label\b.*?</\1>', re.S)
_SHORT_LINK = re.compile(rf'(<a\b[^<>]*>)((?:[A-Za-z][\w-]{{1,11}} )?[{HAN}]{{2,9}})(?=</a>)')
_SKIP = re.compile(r'(<(script|style)\b.*?</\2>)', re.S)


def _join(match):
    before, after = match.groups()
    # Two links or two labels next to each other keep the space that separates them.
    if any('</' + tag in before and '<' + tag in after for tag in ('a', 'span', 'strong')):
        return match[0]
    return before + after


def close_spaces(text):
    """Drop the spaces that English needs and Chinese does not, across inline tags."""
    text = _LATIN_LINK.sub(r'\1 ', text)
    text = _AFTER_MARK.sub(r'\1\2', text)
    text = _BEFORE_MARK.sub(r'\1\2', text)
    return _BETWEEN_HAN.sub(_join, text)


def plain(value):
    """A translated string for a place without line breaks, such as an attribute."""
    return close_spaces(value.replace(BREAK, ''))


def typeset(page):
    """Spaces, numbers with their units, and line ends of a translated page."""
    parts = _SKIP.split(page)
    out = []
    for i in range(0, len(parts), 3):
        text = close_spaces(parts[i])
        text = ''.join(piece if piece.startswith('<') else _NUMBER.sub('\u00a0', piece)
                       for piece in re.split(r'(<[^<>]*>)', text))
        # No short link in a label is cut in half, and no paragraph ends in a line of one or two characters.
        text = _LABEL.sub(lambda label: _SHORT_LINK.sub(r'\1<span class="keep">\2</span>', label[0]), text)
        text = _LAST_LINK.sub(r'<span class="keep">\1</span>', text)
        text = _LAST_WORDS.sub(r'<span class="keep">\1</span>', text)
        out.append(text)
        if i + 1 < len(parts):
            out.append(parts[i + 1])
    return ''.join(out)
