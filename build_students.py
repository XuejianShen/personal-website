#!/usr/bin/env python3
"""Fill the student lists on the Mentoring page from students.txt.

    python3 build_students.py            update pages/group.html and its Chinese version
    python3 build_students.py --check    only say what would change

Edit students.txt, never the student lists in pages/group.html.
"""
import argparse
import html
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'students.txt'
PAGE = ROOT / 'pages' / 'group.html'
CHINESE = ROOT / 'translations' / 'pages.zh-CN.json'
LEVELS = {'Graduate student': '研究生', 'Undergraduate student': '本科生', "Master's student": '硕士生', 'Postdoc': '博士后'}
FIELDS = {'level', 'where', 'years', 'before', 'before in Chinese', 'about', 'about in Chinese', 'website', 'note'}
T = '\t' * 8


def fail(message):
    raise SystemExit('students.txt: ' + message + '\nNothing was changed.')


def read(text):
    """[(section, date, [student, ...]), ...]; a student is a dict of fields, with every note kept in order"""
    sections, student, last = {}, None, None
    for number, line in enumerate(text.splitlines(), 1):
        line = line.strip()
        if not line or line.startswith('#'):
            last = None if not line else last
            continue
        if re.fullmatch(r'=+ .+ =+', line):
            title, _, date = line.strip('= ').partition(', as of ')
            if title not in ('Current students', 'Alumni'):
                fail(f'line {number}: a section must be "Current students" or "Alumni"')
            sections[title] = {'date': date, 'people': []}
            current, student, last = sections[title], None, None
        elif re.fullmatch(r'\[.+\]', line):
            if not sections:
                fail(f'line {number}: a student comes before the first section')
            student, last = {'name': line[1:-1].strip(), 'note': []}, None
            current['people'].append(student)
        else:
            key, colon, value = line.partition(':')
            key = key.strip()
            if colon and key in FIELDS:
                if student is None:
                    fail(f'line {number}: "{key}" is not under a student')
                if key == 'note':
                    student['note'].append(value.strip())
                elif key in student:
                    fail(f'line {number}: "{key}" appears twice for {student["name"]}')
                else:
                    student[key] = value.strip()
                last = key
            elif student is not None and last:       # a long text may run over several lines
                if last == 'note':
                    student['note'][-1] += ' ' + line
                else:
                    student[last] = (student[last] + ' ' + line).strip()
            else:
                fail(f'line {number}: cannot read "{line[:60]}"')
    if set(sections) != {'Current students', 'Alumni'}:
        fail('both sections, "Current students" and "Alumni", are needed')
    for section in sections.values():
        for person in section['people']:
            for key in ('level', 'where', 'years'):
                if not person.get(key):
                    fail(f'{person["name"]} has no "{key}"')
            if person['level'] not in LEVELS:
                fail(f'{person["name"]}: level must be one of ' + ', '.join(LEVELS))
            if person.get('website') and not re.fullmatch(r'https?://[^\s"<>]+', person['website']):
                fail(f'{person["name"]}: the website must be one full address, starting with https://')
            if any('--' in note for note in person['note']):
                fail(f'{person["name"]}: a note cannot contain two hyphens in a row')
    return sections


def text(value):
    return html.escape(value, quote=False).replace("'", '&#x27;')


def current(person):
    lines = [f'<p class="student-level">{text(person["level"])}</p>',
             f'<h3 lang="en" translate="no">{text(person["name"])}</h3>',
             f'<p class="student-detail"><span class="student-institution">{text(person["where"])}</span><span class="student-years">{text(person["years"])}</span></p>']
    if person.get('before'):
        lines.append(f'<p class="student-previous">{text(person["before"])}</p>')
    lines += [f'<!-- {note} -->' for note in person['note']]
    if person.get('about'):
        lines.append(f'<p class="student-research">{text(person["about"])}</p>')
    if person.get('website'):
        lines.append(f'<a class="student-website" href="{html.escape(person["website"])}" target="_blank" rel="noopener" aria-label="{html.escape(person["name"])} — personal website">Personal website <span aria-hidden="true">↗</span></a>')
    return [T + '<li class="student">'] + [T + '\t' + line for line in lines] + [T + '</li>']


def alumnus(person):
    return [T + '<li class="alumnus">', T + f'\t<h3 lang="en" translate="no">{text(person["name"])}</h3>',
            T + f'\t<p class="alumni-detail"><span>{text(person["level"])}</span><span>{text(person["where"])}</span></p>',
            T + f'\t<span class="student-years">{text(person["years"])}</span>', T + '</li>']


def replace(page, pattern, new, what):
    page, count = re.subn(pattern, lambda match: match[1] + new + match[2], page, flags=re.S)
    if count != 1:
        raise SystemExit(f'pages/group.html: the place for {what} was not found once. Nothing was changed.')
    return page


def fill(page, sections):
    for title, css, make in (('Current students', 'student-list', current), ('Alumni', 'alumni-list', alumnus)):
        people = sections[title]['people']
        rows = '\r\n'.join(line for person in people for line in make(person))
        page = replace(page, rf'(<ul class="{css}">\r\n).*?(\r\n\t{{7}}</ul>)', rows, title)
        page = replace(page, rf'(">{title} <span class="student-count">)\d+(</span>)', str(len(people)), f'the number of {title}')
    if sections['Current students']['date']:
        page = replace(page, r'(<p>As of )[^<]*(</p>)', text(sections['Current students']['date']), 'the date')
    return page


def translate(table, page, sections):
    """put the Chinese from students.txt into the translation table, and drop texts that are gone; returns a list of warnings"""
    old = {html.unescape(t) for t in re.findall(r'<p class="student-(?:previous|research)">(.*?)</p>', page, flags=re.S)}
    new, warnings, missing = set(), [], []
    chinese_before = {table[key] for key in old if key in table}
    for title in sections:
        for person in sections[title]['people']:
            for key in ('before', 'about'):
                english = ' '.join(person.get(key, '').split())
                if not english or title == 'Alumni':
                    continue
                chinese = person.get(key + ' in Chinese', '')
                if not chinese:
                    missing.append(f'{person["name"]} ("{key} in Chinese")')
                    continue
                if english not in old and chinese in chinese_before:
                    warnings.append(f'{person["name"]}: the English "{key}" changed but its Chinese did not')
                table[english] = chinese
                new.add(english)
            table.setdefault(person['level'], LEVELS[person['level']])
            table.setdefault(person['where'], person['where'])
            ongoing = re.fullmatch(r'(\d{4})–present', person['years'])
            if ongoing:
                table.setdefault(person['years'], ongoing[1] + ' 年至今')
    if missing:
        fail('Chinese is missing for ' + ', '.join(missing))
    for key in old - new:
        table.pop(key, None)
    return warnings


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--check', action='store_true', help='only say what would change')
    check = parser.parse_args().check
    sections = read(SOURCE.read_text(encoding='utf-8-sig'))
    before = PAGE.read_bytes().decode('utf-8')
    raw = CHINESE.read_bytes().decode('utf-8')
    table = json.loads(raw)
    page = fill(before, sections)
    original = dict(table)
    for warning in translate(table, before, sections):
        print('Note:', warning)
    english, chinese = page != before, table != original
    print(f'{len(sections["Current students"]["people"])} current students, {len(sections["Alumni"]["people"])} alumni.', end=' ')
    if check or not (english or chinese):
        print('The page is up to date.' if not (english or chinese) else 'The page needs an update: run python3 build_students.py')
        return int(check and (english or chinese))
    PAGE.write_bytes(page.encode('utf-8'))
    newline = '\r\n' if '\r\n' in raw else '\n'
    CHINESE.write_bytes((json.dumps(table, ensure_ascii=False, indent=2) + '\n').replace('\n', newline).encode('utf-8'))
    print('pages/group.html is updated.')
    return subprocess.run([sys.executable, str(ROOT / 'build_translations.py')], cwd=ROOT).returncode


if __name__ == '__main__':
    sys.exit(main())
