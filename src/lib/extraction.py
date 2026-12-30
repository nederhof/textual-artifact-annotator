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
			word_style = div[0].get('style') if div else 'direction:ltr'
			words.append({ 'id': word_id, 'text': word_text, 'style': word_style })
		else:
			words.append({ 'type': 'label', 'text': element.text })
	item_records = { 'direction': 'lr', 'items': words, 'font': unit }
	return item_records

def convert_seg_to_seg(seg, rtl, footnote_records):
	typ = seg.get('type')
	if typ == 'hieroglyphic':
		cl = 'hieroglyphic-rtl' if rtl else "hieroglyphic-ltr"
	else:
		cl = typ
	seg_html = etree.Element('div', { 'class': cl })
	convert_with_footnotes(seg, seg_html, footnote_records)
	return seg_html

def convert_ab_to_phrase(ab, footnote_records, with_id=False, force_ltr=False):
	style = ab.get('style')
	rtl = style == 'direction:rtl' and not force_ltr
	if with_id:
		ab_id = ab.get(XML_ID)
		phrase_html = etree.Element('div', { 'id': ab_id, 'class': 'phrase focusable' })
	else:
		phrase_html = etree.Element('div', { 'class': 'phrase' })
	for seg in ab.xpath('./tei:seg', namespaces=NS_TEI):
		phrase_html.append(convert_seg_to_seg(seg, rtl, footnote_records))
	return phrase_html

def convert_div_to_section(div, footnote_records, force_ltr=False):
	div_id = div.get(XML_ID)
	section_html = etree.Element('div', { 'id': div_id, 'class': 'focusable' })
	for child in div:
		if child.tag == TEI_name('head'):
			h2 = etree.SubElement(section_html, 'h2')
			h2.text = child.text
		if child.tag == TEI_name('label'):
			h3 = etree.SubElement(section_html, 'h3')
			h3.text = child.text
		elif child.tag == TEI_name('ab'):
			section_html.append(convert_ab_to_phrase(child, footnote_records, force_ltr=force_ltr))
	return section_html

def convert_to_sections(file, footnote_records, force_ltr=False):
	tree = etree.parse(file)
	body = tree.find('.//tei:body', namespaces=NS_TEI)
	return [convert_div_to_section(div, footnote_records, force_ltr=force_ltr) \
			for div in body.findall('tei:div', namespaces=NS_TEI)]

def convert_to_phrases(file, footnote_records, force_ltr=False):
	tree = etree.parse(file)
	body = tree.find('.//tei:body', namespaces=NS_TEI)
	return [convert_ab_to_phrase(ab, footnote_records, with_id=True, force_ltr=force_ltr) \
			for ab in body.findall('.//tei:ab', namespaces=NS_TEI)]

def convert_to_lexicon(file):
	tree = etree.parse(file)
	body = tree.find('.//tei:body', namespaces=NS_TEI)
	return [convert_ab_to_div(div) for ab in body.findall('tei:ab', namespaces=NS_TEI)]

def convert_with_footnotes(src, dst, footnote_records):
	append_text(dst, src.text)
	for child in src:
		if child.tag == TEI_name('note'):
			footnote_records.add(dst, child)
		append_text(dst, child.tail)

def convert_to_children(src, dst):
	append_text(dst, src.text)
	for child in src:
		if child.tag == TEI_name('hi'):
			elem = etree.SubElement(dst, 'b')
			convert_to_children(child, elem)
		elif child.tag == TEI_name('seg'):
			seg_type = child.get('type')
			if seg_type == 'transliteration':
				elem = etree.SubElement(dst, 'span', {'class': seg_type})
			elif seg_type == 'hieroglyphic-ltr':
				elem = etree.SubElement(dst, 'span', {'class': 'hieroglyphic-ltr'})
			else:
				elem = etree.SubElement(dst, 'span')
			convert_to_children(child, elem)
		elif child.tag == TEI_name('ref'):
			target = seg_type = child.get('target')
			elem = etree.SubElement(dst, 'a', {'href': target})
			convert_to_children(child, elem)
		append_text(dst, child.tail) 

def append_text(parent, text):
	if not text:
		return
	if len(parent):
		parent[-1].tail = (parent[-1].tail or "") + text
	else:
		parent.text = (parent.text or "") + text

class Footnotes:
	def __init__(self, page_id):
		self.page_id = page_id
		self.footnotes = []

	def labels(self, i):
		return f'{self.page_id}-forward-{i}', f'{self.page_id}-backward-{i}'

	def add(self, dst, text):
		self.footnotes.append(text)
		n = len(self.footnotes)
		forward, backward = self.labels(n)
		sup = etree.SubElement(dst, 'sup')
		a = etree.SubElement(sup, 'a', href=f'#{forward}', id=backward)
		a.text = str(n)

	def flush_footnotes(self, parent):
		if len(self.footnotes) > 0:
			notes = etree.SubElement(parent, 'h3', {'class': 'noteheader'})
			notes.text = 'Notes'
			ol = etree.SubElement(parent, 'ol', {'class': 'notes'})
			for n, text in enumerate(self.footnotes, 1):
				forward, backward = self.labels(n)
				li = etree.SubElement(ol, 'li', id=forward)
				convert_to_children(text, li)
				back = etree.SubElement(li, 'a', href=f'#{backward}')
				back.text = '↩'
