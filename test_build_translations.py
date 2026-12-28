"""Checks for corresponding language pages, shared scientific data, and path safety."""

from html import escape
from html.parser import HTMLParser
import json
import datetime as dt
from pathlib import Path
import re
import unittest
from urllib.parse import urlsplit, unquote
from urllib.robotparser import RobotFileParser
import xml.etree.ElementTree as ET

import build_projects
import build_translations as translations
import chinese_text


class Inventory(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags=[]
    def handle_starttag(self,tag,attrs):
        self.tags.append((tag,dict(attrs)))


class TranslationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.outputs=translations.plan_outputs()

    def test_generation_is_current_and_idempotent(self):
        for path,content in self.outputs.items():
            self.assertEqual(path.read_bytes(),content,str(path))
        self.assertEqual(translations.plan_outputs(self.outputs),self.outputs)

    def test_each_page_has_its_corresponding_switch_notice_and_seo_links(self):
        for english,chinese in translations.PAGE_PAIRS.items():
            for relative,chinese_version in ((english,False),(chinese,True)):
                text=self.outputs[translations.ROOT/relative].decode()
                parser=Inventory(); parser.feed(text)
                expected_lang='zh-CN' if chinese_version else 'en'
                self.assertIn(('html',{'lang':expected_lang}),parser.tags)
                alternates={a['hreflang']:a['href'] for tag,a in parser.tags if tag=='link' and a.get('rel')=='alternate'}
                self.assertEqual(alternates,{'en':translations.public_url(english),'zh-CN':translations.public_url(chinese),'x-default':translations.public_url(english)})
                expected_url = translations.public_url(relative)
                self.assertEqual([a['href'] for tag,a in parser.tags if tag=='link' and a.get('rel')=='canonical'], [expected_url])
                self.assertEqual([a['content'] for tag,a in parser.tags if tag=='meta' and a.get('property')=='og:url'], [expected_url])
                switches=[a for tag,a in parser.tags if 'language-option' in a.get('class','').split()]
                self.assertEqual(len(switches),2)
                self.assertEqual([a['lang'] for a in switches],['en','zh-CN'])
                for choice,destination_path in zip(switches,[english,chinese]):
                    destination=(Path(relative).parent/choice['href']).resolve()
                    self.assertEqual(destination,(translations.ROOT/destination_path).resolve())
                    self.assertEqual(choice['translate'],'no')
                active=[a for a in switches if a.get('aria-current')=='true']
                self.assertEqual(len(active),1)
                self.assertEqual(active[0]['lang'],expected_lang)
                self.assertIn('is-active',active[0]['class'].split())
                notices=[a for tag,a in parser.tags if 'translation-notice' in a.get('class','').split()]
                self.assertEqual(len(notices),int(chinese_version))
                if chinese_version:self.assertIn(translations.NOTICE,text)
                self.assertEqual(text.count('<main '),1)
                self.assertEqual(text.count('<h1'),1)

    def test_theme_control_and_early_script_on_every_page(self):
        for english, chinese in translations.PAGE_PAIRS.items():
            for relative, label in ((english, 'Dark mode'), (chinese, '深色模式')):
                with self.subTest(page=relative):
                    path = translations.ROOT / relative
                    parser = Inventory()
                    parser.feed(self.outputs[path].decode())
                    buttons = [a for tag, a in parser.tags
                               if tag == 'button' and 'theme-toggle' in a.get('class', '').split()]
                    self.assertEqual([(a.get('aria-label'), a.get('aria-pressed')) for a in buttons],
                                     [(label, 'false')])
                    scripts = [(i, a['src']) for i, (tag, a) in enumerate(parser.tags)
                               if tag == 'script' and a.get('src', '').endswith('/theme.js')]
                    self.assertEqual(len(scripts), 1)
                    position, src = scripts[0]
                    self.assertEqual((path.parent / src).resolve(), translations.ROOT / 'assets/js/theme.js')
                    first_stylesheet = next(i for i, (tag, a) in enumerate(parser.tags)
                                            if tag == 'link' and a.get('rel') == 'stylesheet')
                    self.assertLess(position, first_stylesheet)

    def test_rebased_assets_and_links_exist(self):
        for relative in translations.PAGE_PAIRS.values():
            parser=Inventory();parser.feed(self.outputs[translations.ROOT/relative].decode())
            for tag,attrs in parser.tags:
                refs=[attrs[key] for key in ('href','src','poster','data-src') if key in attrs]
                if 'srcset' in attrs:refs.extend(v.strip().split()[0] for v in attrs['srcset'].split(','))
                if 'style' in attrs:refs.extend(m[1] for m in re.findall(r'url\(([\'"]?)([^)\'\"]+)\1\)',attrs['style']))
                for ref in refs:
                    url=urlsplit(ref)
                    if url.scheme or url.netloc or not url.path:continue
                    self.assertTrue((translations.ROOT/relative).parent.joinpath(unquote(url.path)).exists(),(relative,ref))

    def test_research_uses_chinese_bundle_and_preserves_ids(self):
        for filename in ('research1.html','research3.html'):
            text=self.outputs[translations.ROOT/'zh'/filename].decode()
            self.assertIn('../assets/js/projects-data.zh-CN.js',text)
            self.assertNotIn('src="../assets/js/projects-data.js"',text)
            self.assertIn('data-category=',text)

    def test_citations_and_roles_match_english(self):
        english=self.outputs[translations.ROOT/'pages/publications.html'].decode()
        chinese=self.outputs[translations.ROOT/'zh/publications.html'].decode()
        def titles(text):return re.findall(r'<a class="pub-title-link"[^>]*>(.*?)</a>',text)
        self.assertEqual(titles(english),titles(chinese))
        for label,count in [('pub-item',36),('pub-journal',31),('pub-arxiv',35)]:
            self.assertEqual(chinese.count('class="'+label+'"'),count)
        self.assertIn('参与指导的论文',chinese)
        self.assertIn('lang="en"',chinese)

    def test_chinese_press_cards_translate_headlines_and_outlet_labels(self):
        page = self.outputs[translations.ROOT / 'zh/press.html'].decode()
        section = re.search(r'(<ul class="press-stories">.*?</ul>)\s*</article>', page, re.S)
        self.assertIsNotNone(section)
        stories = ET.fromstring(section[1]).findall('li')
        self.assertTrue(stories)
        han = r'[\u3400-\u9fff]'
        for story in stories:
            self.assertRegex(story.findtext('h3[@class="press-story-title"]', ''), han)
            links = story.findall('ul[@class="press-outlets"]/li/a')
            self.assertTrue(links)
            for link in links:
                with self.subTest(url=link.get('href')):
                    self.assertRegex(''.join(link.itertext()), han)
                    headline = link.get('title', '').partition('：')[2]
                    self.assertRegex(headline, han)

    def test_project_text_and_papers_are_in_the_static_pages(self):
        english, chinese = build_projects.load_projects()
        for folder, projects in [('pages', english), ('zh', chinese)]:
            found = []
            for filename in build_projects.RESEARCH_PAGES:
                page = self.outputs[translations.ROOT / folder / filename].decode()
                found.extend(re.findall(r'<section class="project-summary" id="([^"]+)">(.*?)</section>', page, re.S))
            self.assertCountEqual([project_id for project_id, _ in found], [p['id'] for p in projects])
            blocks = dict(found)
            for project in projects:
                block = blocks[project['id']]
                self.assertIn('<h4>' + escape(project['title']) + '</h4>', block)
                self.assertIn(project['description'], block)
                for link in project['paperLinks']:
                    self.assertIn(f'<a href="{escape(link["url"])}">{escape(link["label"])}</a>', block)

    def test_dynamic_counts_follow_prospective_data(self):
        path=translations.ROOT/'publication_metrics.json'
        metrics=json.loads(path.read_text());metrics['citation_count']=12345
        metrics['selected_citation_count']=9876
        outputs=translations.plan_outputs({path:json.dumps(metrics).encode()})
        text=outputs[translations.ROOT/'zh/index.html'].decode()
        self.assertIn('12,345',text)
        self.assertIn('9,876',text)
        date=dt.date.fromisoformat(metrics['updated'])
        self.assertIn(f'{date.year}年{date.month}月{date.day}日',text)

    def test_sitemap_lists_both_language_versions(self):
        root=ET.fromstring(self.outputs[translations.ROOT/'sitemap.xml'])
        ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
        locations=[node.text for node in root.findall('s:url/s:loc',ns)]
        self.assertEqual(len(locations),len(set(locations)))
        self.assertTrue(all(url.startswith(translations.BASE) for url in locations))
        robots = RobotFileParser()
        robots.parse((translations.ROOT / 'robots.txt').read_text().splitlines())
        self.assertEqual(robots.site_maps(), [translations.BASE + 'sitemap.xml'])
        for agent in ('Googlebot', 'bingbot', 'OAI-SearchBot'):
            self.assertTrue(all(robots.can_fetch(agent, url) for url in locations))
        for english,chinese in translations.PAGE_PAIRS.items():
            self.assertIn(translations.public_url(english),locations)
            self.assertIn(translations.public_url(chinese),locations)


class ChineseTextTests(unittest.TestCase):
    def test_spaces_next_to_chinese_are_dropped_across_inline_tags(self):
        for before, after in [
            ('影片： <a href="x">Springel</a> 、 CC', '影片：<a href="x">Springel</a>、CC'),
            ('是 <strong>哈佛大学</strong> 的', '是<strong>哈佛大学</strong>的'),
            ('<cite>韦布</cite> 早期宇宙', '<cite>韦布</cite>早期宇宙'),
            ('<a href="x">Tools</a>和 <a href="y">Font</a>', '<a href="x">Tools</a> 和 <a href="y">Font</a>'),
            ('见 <a href="x">综述</a>）。 </p>', '见<a href="x">综述</a>）。</p>'),
        ]:
            with self.subTest(text=before):
                self.assertEqual(chinese_text.close_spaces(before), after)

    def test_spaces_that_separate_things_stay(self):
        for text in ('在 Frontier 上运行', '<a href="x">阅读研究</a> <a href="y">回到开头</a>',
                     '<span class="stop">4</span> <span>教它</span>', '<p>一</p>\n\t<p>二</p>'):
            with self.subTest(text=text):
                self.assertEqual(chinese_text.close_spaces(text), text)

    def test_line_ends_and_numbers_hold_together(self):
        self.assertEqual(chinese_text.typeset('<p>它们已经存在了 15 亿年之久，直到今天。</p>'),
                         '<p>它们已经存在了 15\u00a0亿年之久，<span class="keep">直到今天。</span></p>')
        self.assertEqual(chinese_text.typeset('<p>很短。</p>'), '<p>很短。</p>')
        self.assertEqual(chinese_text.typeset('<p>共 16 颗恒星</p>'), '<p>共 16<span class="keep">\u00a0颗恒星</span></p>')
        self.assertEqual(chinese_text.typeset('<p>见<a href="x">让星系停止形成恒星</a>。</p>'),
                         '<p>见<a href="x">让星系停止<span class="keep">形成恒星</span></a>。</p>')
        menu = '<li><a href="x">从宇宙的婴儿照开始</a></li>'
        self.assertEqual(chinese_text.typeset(menu), menu)
        script = '<script>var a = "中 文，直到今天。</p>";</script>'
        self.assertEqual(chinese_text.typeset(script), script)

    def test_short_links_in_labels_stay_whole(self):
        label = '<figcaption class="wall-label"><p>影片：某某。<a href="x">%s</a></p></figcaption>'
        self.assertEqual(chinese_text.typeset(label % '在导览中观看'),
                         label % '<span class="keep">在导览中观看</span>')

    def test_break_marks_become_wbr_in_headings_and_vanish_elsewhere(self):
        self.assertEqual(chinese_text.plain('暗物质的本质¦是什么？'), '暗物质的本质是什么？')
        for relative in translations.PAGE_PAIRS.values():
            text = translations.plan_outputs()[translations.ROOT / relative].decode()
            with self.subTest(page=relative):
                self.assertNotIn(chinese_text.BREAK, text)
                outside = re.sub(r'<(h1|h2|h3|cite)\b.*?</\1>', '', text, flags=re.S)
                outside = re.sub(r'<p class="intro-line">.*?</p>', '', outside, flags=re.S)
                self.assertEqual(outside.count('<wbr'), 0)


if __name__=='__main__':
    unittest.main()
