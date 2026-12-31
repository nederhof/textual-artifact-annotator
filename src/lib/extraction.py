from lxml import etree
from pathlib import Path

TEI = 'http://www.tei-c.org/ns/1.0'
NS_TEI = { 'tei': TEI }
NS_XML = 'http://www.w3.org/XML/1998/namespace'
XML_ID = f'{{{NS_XML}}}id'
def TEI_name(name):
	return f'{{{TEI}}}{name}'

def extract_graphics(tree):
	graphics = tree.getroot().get('graphics')
	ext = Path(graphics).suffix.lower()
	match ext:
		case '.jpg' | '.jpeg' | '.png': 
			typ = '2d'
		case '.glb': 
			typ = '3d'
		case _: 
			typ = None
	return graphics, typ

def extract_resources(tree):
	return [div.get('file') for div in tree.xpath('//resource[@file]')]
 
def extract_hieroglyphic(path, tree):
	hieros = []
	resource_files = extract_resources(tree)
	for resource_file in resource_files:
		resource_path = path / resource_file
		resource_tree = etree.parse(resource_path)
		for seg in resource_tree.xpath('//tei:seg[@type="hieroglyphic"]', namespaces=NS_TEI):
			hieros.append(seg.text)
	return hieros
 
def extract_commentary(tree):
	commentaries = []
	for div in tree.xpath('//div[@id and @class="focusable"]'):
		div_id = div.get('id')
		commentaries.append({ 'id': div_id, 'text': div_id })
	item_records = { 'direction': 'lr', 'items': commentaries, 'font': 'normal' }
	return item_records

def extract_sections(file):
	tree = etree.parse(file)
	sections = []
	for div in tree.xpath('//tei:div[tei:head[@type="editorial"]]', namespaces=NS_TEI):
		div_id = div.get(XML_ID)
		head = div.find('tei:head[@type="editorial"]', namespaces=NS_TEI)
		div_text = head.text
		sections.append({ 'id': div_id, 'text': div_text })
	item_records = { 'direction': 'lr', 'items': sections, 'font': 'normal' }
	return item_records

def extract_phrases(file):
	tree = etree.parse(file)
	phrases = []
	for element in tree.xpath('//tei:ab | //tei:head[@type="editorial"]', namespaces=NS_TEI):
		if element.tag == TEI_name('ab'):
			phrase_id = element.get(XML_ID)
			seg = element.find('tei:seg[@type="hieroglyphic"]', namespaces=NS_TEI)
			phrase_text = seg.text
			phrase_style = element.get('style')
			phrases.append({ 'id': phrase_id, 'text': phrase_text, 'style': phrase_style })
		else:
			phrases.append({ 'type': 'label', 'text': element.text })
	phrase_records = { 'direction': 'lr', 'items': phrases, 'font': 'hieroglyphic' }
	return phrase_records

def extract_words(file, unit):
	tree = etree.parse(file)
	words = []
	for element in tree.xpath('//tei:w | //tei:label[@type="editorial"]', namespaces=NS_TEI):
		if element.tag == TEI_name('w'):
			word_id = element.get(XML_ID)
			div = element.xpath('ancestor::tei:div[@style][1]', namespaces=NS_TEI)
			seg = element.find(f"tei:seg[@type='{unit}']", NS_TEI)
			word_text = seg.text
			word_style = div[0].get('style') if div else 'direction:hlr'
			words.append({ 'id': word_id, 'text': word_text, 'style': word_style })
		else:
			words.append({ 'type': 'label', 'text': element.text })
	item_records = { 'direction': 'lr', 'items': words, 'font': unit }
	return item_records

def convert_seg_to_html(seg, footnote_records, markers=False):
	typ = seg.get('type')
	style = seg.get('style')
	if typ == 'hieroglyphic':
		if style:
			seg_html = etree.Element('div', { 'class': 'hieroglyphic-hlr' })
		else:
			seg_html = etree.Element('div')
	else:
		seg_html = etree.Element('div', { 'class': typ })
	if typ == 'hieroglyphic' and markers:
		add_direction_elem(style, seg_html)
	convert_to_children(seg, seg_html, footnote_records)
	return seg_html

def add_direction_elem(style, parent):
	match style:
		case 'writing-mode: hlr': marker_text = '\u2190'
		case 'writing-mode: hrl': marker_text = '\u2192'
		case 'writing-mode: vlr': marker_text = '\U0001F8C0'
		case 'writing-mode: vrl': marker_text = '\U0001F8C1'
		case _: return
	marker = etree.SubElement(parent, 'span', { 'class': 'direction-marker' })
	marker.text = marker_text

# TODO not currently needed
def convert_ab_to_html(ab, footnote_records, focus_unit):
	if focus_unit == 'phrases':
		ab_id = ab.get(XML_ID)
		phrase_html = etree.Element('div', { 'id': ab_id, 'class': 'phrase focusable' })
	else:
		phrase_html = etree.Element('div', { 'class': 'phrase' })
	for seg in ab.xpath('./tei:seg', namespaces=NS_TEI):
		phrase_html.append(convert_seg_to_seg(seg, rtl, footnote_records))
	return [phrase_html]

def convert_text_to_html(file, footnote_records, focus_unit, markers=False):
	tree = etree.parse(file)
	body = tree.find('.//tei:body', namespaces=NS_TEI)
	phrases = []
	for child in body:
		phrases.extend(convert_elem_to_html(child, footnote_records, focus_unit, markers=markers))
	return phrases

def convert_elem_to_html(elem, footnote_records, focus_unit, markers=False):
	if elem.tag == TEI_name('div'):
		h2_html = etree.Element('h2')
		convert_to_children(elem, h2_html, footnote_records)
		elems_html = [h2_html]
		for child in elem:
			for c in convert_elem_to_html(child, footnote_records, focus_unit, markers=markers):
				elems_html.append(c)
		if focus_unit == 'sections':
			div_id = elem.get(XML_ID)
			section_html = etree.Element('div', { 'id': div_id, 'class': 'focusable' })
			for c in elems_html:
				section_html.append(c)
			return [section_html]
		else:
			return elems_html
	elif elem.tag == TEI_name('head'):
		h2_html = etree.Element('h2')
		convert_to_children(elem, h2_html, footnote_records)
		return [h2_html]
	elif elem.tag == TEI_name('cb'):
		name = elem.get('n')
		h3_html = etree.Element('h3')
		h3_html.text = name
		return [h3_html]
	elif elem.tag == TEI_name('ab'):
		style = elem.get('style')
		if focus_unit == 'phrases':
			ab_id = elem.get(XML_ID)
			phrase_html = etree.Element('div', { 'id': ab_id, 'class': 'phrase focusable' })
		else:
			phrase_html = etree.Element('div', { 'class': 'phrase' })
		for child in elem:
			phrase_html.append(convert_seg_to_html(child, footnote_records, markers=markers))
		return [phrase_html] + footnote_records.get_footnotes()
	elif elem.tag == TEI_name('note') and elem.get('type') == 'commentary':
		p = etree.Element('p', { 'class': 'commentary' })
		convert_to_children(elem, p, footnote_records)
		return [p]
	else:
		return []

# TODO not implemented
def convert_to_lexicon(file):
	tree = etree.parse(file)
	body = tree.find('.//tei:body', namespaces=NS_TEI)
	return [convert_ab_to_div(div) for ab in body.findall('tei:ab', namespaces=NS_TEI)]

def convert_to_children(src, dst, footnote_records, inline=False):
	append_text(dst, src.text)
	for child in src:
		typ = child.get('type')
		if child.tag == TEI_name('note') and typ == 'footnote' and footnote_records:
			footnote_records.add(dst, child)
		elif child.tag == TEI_name('hi'):
			elem = etree.SubElement(dst, 'b')
			convert_to_children(child, elem, footnote_records, inline=inline)
		elif child.tag == TEI_name('seg'):
			seg_type = child.get('type')
			seg_style = child.get('style')
			if seg_style or seg_type == 'hieroglyphic':
				cl = 'hieroglyphic-hlr'
				if inline:
					cl += ' hieroglyphic-inline'
				else:
					add_direction_elem(seg_style, dst)
				elem = etree.SubElement(dst, 'span', {'class': cl})
			elif seg_type == 'transliteration':
				elem = etree.SubElement(dst, 'span', {'class': seg_type})
			else:
				elem = etree.SubElement(dst, 'span')
			convert_to_children(child, elem, footnote_records, inline=inline)
		elif child.tag == TEI_name('ref'):
			target = child.get('target')
			elem = etree.SubElement(dst, 'a', {'href': target})
			convert_to_children(child, elem, footnote_records, inline=inline)
		append_text(dst, child.tail) 

def append_text(parent, text):
	if not text:
		return
	if len(parent):
		parent[-1].tail = (parent[-1].tail or '') + text
	else:
		parent.text = (parent.text or '') + text

class Footnotes:
	def __init__(self, page_id, make_section):
		self.page_id = page_id
		self.make_section = make_section
		self.footnotes = []

	def labels(self, i):
		return f'{self.page_id}-forward-{i}', f'{self.page_id}-backward-{i}'

	def simple_label(self, i):
		return chr(ord("a") + i) if i < 26 else str(i - 26)

	def add(self, dst, text):
		self.footnotes.append(text)
		n = len(self.footnotes)
		if self.make_section:
			forward, backward = self.labels(n)
			sup = etree.SubElement(dst, 'sup')
			a = etree.SubElement(sup, 'a', href=f'#{forward}', id=backward)
			a.text = str(n)
		else:
			sup = etree.SubElement(dst, 'sup', {'class': 'footnote-marker'})
			sup.text = self.simple_label(n-1)

	def make_footnote_section(self, parent):
		if len(self.footnotes) > 0:
			notes = etree.SubElement(parent, 'h3', {'class': 'note-header'})
			notes.text = 'Notes'
			ol = etree.SubElement(parent, 'ol', {'class': 'notes'})
			for n, text in enumerate(self.footnotes, 1):
				forward, backward = self.labels(n)
				li = etree.SubElement(ol, 'li', id=forward)
				convert_to_children(text, li, None, inline=True)
				back = etree.SubElement(li, 'a', href=f'#{backward}')
				back.text = '↩'
			self.footnotes = []

	def get_footnotes(self):
		if not self.make_section and len(self.footnotes) > 0:
			if False:
				ol = etree.Element('ol', {'class': 'custom-notes'})
				for n, text in enumerate(self.footnotes):
					forward, backward = self.labels(n)
					li = etree.SubElement(ol, 'li', {'data-label': self.simple_label(n)})
					convert_to_children(text, li, None, inline=True)
				self.footnotes = []
				return [ol]
			notes = []
			for n, text in enumerate(self.footnotes):
				note = etree.Element('div', {'class': 'footnote-text'})
				sup = etree.Element('sup', {'class': 'footnote-marker'})
				sup.text = self.simple_label(n)
				note.append(sup)
				convert_to_children(text, note, None, inline=True)
				notes.append(note)
			self.footnotes = []
			return notes
		else:
			return []
