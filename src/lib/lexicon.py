from collections import OrderedDict
from lxml import etree
import json
import unicodedata

from lib.extraction import convert_to_children

TEI = 'http://www.tei-c.org/ns/1.0'
NS_TEI = { 'tei': TEI }
NS_XML = 'http://www.w3.org/XML/1998/namespace'
XML_ID = f'{{{NS_XML}}}id'
def TEI_name(name):
	return f'{{{TEI}}}{name}'

LEXICON_TYPES = ['basic', 'gods', 'names', 'places']

ALPHABET = 'ꜣjyꜥwbpfmnrlhḥḫẖzsšqkgtṯdḏ'
ALPHABET_ORDER = { c: i for i, c in enumerate(ALPHABET)}
def transliteration_key(word, pos):
	word = unicodedata.normalize('NFC', word.lower())
	word = word.replace('ẖ', 'ẖ')
	if word.endswith('t') and pos and pos.endswith('(f)'):
		word = word[:-1]
	return tuple(ALPHABET_ORDER.get(c, len(ALPHABET_ORDER)) for c in word)

def lemma_key(typ, word):
	lemma = word.find('tei:fs[@type="lemma"]', namespaces=NS_TEI)
	values = { f.get('name'): f.findtext('tei:string', namespaces=NS_TEI)
				for f in lemma.findall('tei:f', namespaces=NS_TEI) }
	transliteration = values.get('transliteration')
	pos = None if typ == 'names' else values.get('pos')
	translation = values.get('translation')
	key = (transliteration_key(transliteration, pos), transliteration, pos, translation)
	return (typ, transliteration, pos, translation, key)

def sense_key(word):
	sense = word.find('tei:fs[@type="sense"]', namespaces=NS_TEI)
	if sense is None:
		return (None, None)
	values = { f.get('name'): f.findtext('tei:string', namespaces=NS_TEI)
				for f in sense.findall('tei:f', namespaces=NS_TEI) }
	return (values.get('transliteration'), values.get('translation'))

def collect_lemmas(paths):
	lemmas = {}
	for typ in LEXICON_TYPES:
		lemmas[typ] = OrderedDict()
	for path in paths:
		tree = etree.parse(path)
		for word in tree.xpath('//tei:w', namespaces=NS_TEI):
			typ = word.get('type')
			if typ == 'gods' or typ == 'places': # treat gods as names
				typ = 'names'
			word_id = word.get(XML_ID)
			key = lemma_key(typ, word)
			record = lemmas[typ].setdefault(key, {'senses': OrderedDict(), 'occurrences': []})
			record['occurrences'].append(word_id)
			sense = sense_key(word)
			if any(value is not None for value in sense):
				record['senses'].setdefault(sense, []).append(word_id)
	return lemmas

def to_lexicon(typ, lemmas):
	elems = []
	lemma_to_occurrences = {}
	if typ != 'basic' or len(lemmas) > 0:
		header = etree.Element('h2')
		header.text = typ.capitalize()
		elems.append(header)
	for i, ((_, transliteration, pos, translation, _), record) in \
				enumerate(sorted(lemmas.items(), key=lambda item: item[0][4]), start=1):
		lemma_id = f'{typ}-lexicon{i:03d}'
		div = etree.Element('div', { 'id': lemma_id, 'class': 'lexical focusable' })
		transliteration_span = etree.SubElement(div, 'span', { 'class': 'transliteration' })
		transliteration_span.text = transliteration
		transliteration_span.tail = ' '
		if pos:
			pos_span = etree.SubElement(div, 'span', { 'class': 'pos' })
			pos_span.text = pos
			pos_span.tail = ' '
		translation_span = etree.SubElement(div, 'span', { 'class': 'translation' })
		translation_span.text = translation
		elems.append(div)
		lemma_to_occurrences[lemma_id] = record['occurrences']
		if len(record['senses'].items()) > 0:
			senses_ul = etree.SubElement(div, 'ul')
			for j, ((sense_transliteration, sense_translation), sense_occurrences) \
						in enumerate(record['senses'].items()):
				sense_id = f'{typ}-lexicon{i:03d}-sense{j:01d}'
				sense_li = etree.SubElement(senses_ul, 'li', { 'id': sense_id, 'class': 'focusable' })
				if sense_transliteration:
					sense_transliteration_span = etree.SubElement(sense_li, 'span', { 'class': 'transliteration' })
					sense_transliteration_span.text = sense_transliteration
					sense_transliteration_span.tail = ' '
				if sense_translation:
					translation_span = etree.SubElement(sense_li, 'span', { 'class': 'translation' })
					translation_span.text = sense_translation
				lemma_to_occurrences[sense_id] = record['occurrences']
	return elems, lemma_to_occurrences

def convert_to_html_lexicon(paths):
	type_to_lemmas = collect_lemmas(paths)
	elements = []
	lemma_to_occurrences = {}
	for typ in LEXICON_TYPES:
		if len(type_to_lemmas[typ]) > 0:
			elems, lem_to_oc = to_lexicon(typ, type_to_lemmas[typ])
			elements.extend(elems)
			lemma_to_occurrences.update(lem_to_oc)
	return elements, lemma_to_occurrences

def convert_to_html_gloss(elem):
	hieroglyphic = ''
	transliteration = ''
	translation = ''
	lemma_translation = ''
	for child in elem:
		if child.tag == TEI_name('seg'):
			typ = child.get('type')
			match typ:
				case 'hieroglyphic':
					hieroglyphic = child.text
				case 'transliteration':
					transliteration = child.text
		elif child.tag == TEI_name('gloss'):
			translation = child.text
		elif child.tag == TEI_name('fs'):
			for f in child:
				if f.tag == TEI_name('f') and f.get('name') == 'translation':
					lemma_translation = ''.join(f.itertext()).strip()
	translation = translation or lemma_translation
	return (hieroglyphic, transliteration, translation) \
			if hieroglyphic or transliteration or translation else None

def convert_to_html_glosses(path):
	tree = etree.parse(path)
	body = tree.find('.//tei:body', namespaces=NS_TEI)
	return convert_elem_to_html_glosses(body)

def convert_elem_to_html_glosses(parent):
	glosses = []
	table = None
	for elem in parent:
		if elem.tag == TEI_name('cb'):
			name = elem.get('n')
			h3_html = etree.Element('h3')
			h3_html.text = name
			glosses.append(h3_html)
			table = None
		elif elem.tag == TEI_name('head'):
			h2_html = etree.Element('h2')
			convert_to_children(elem, h2_html, None)
			glosses.append(h2_html)
			table = None
		elif elem.tag == TEI_name('w'):
			word_id = elem.get(XML_ID)
			gloss = convert_to_html_gloss(elem)
			if gloss: 
				row = etree.Element('tr', { 'class': 'focusable', 'id': word_id })
				cells = [etree.SubElement(row, 'td') for _ in range(3)]
				if table is None:
					table = etree.Element('table', { 'class': 'glosses' })
					glosses.append(table)
				hieroglyphic, transliteration, translation = gloss
				for cell, text, cls in zip(\
						cells,\
						(hieroglyphic, transliteration, translation),\
						('hieroglyphic-hlr', 'transliteration', 'translation')):
					span = etree.SubElement(cell, 'span', { 'class': cls })
					span.text = text
				table.append(row)
		elif elem.tag == TEI_name('div'):
			glosses.extend(convert_elem_to_html_glosses(elem))
			table = None
	return glosses

#######################################################

def child(parent, name, text=None, **attrs):
	e = etree.SubElement(parent, TEI_name(name), attrs)
	if text is not None:
		e.text = text
	return e

def add_references(parent, refs):
	note = child(parent, 'note', type='occurrences')
	for ref in refs:
		child(note, 'ref', target=ref)

def add_sense(entry, lemma, key, refs, params):
	sense = child(entry, 'sense')
	params['sense_id'] += 1
	sense.set(f'{{{NS_XML}}}id', f'sense{params["sense_id"]:03d}')
	if key[0] is not None:
		child(sense, 'lbl', key[0], type='transliteration')
	if key[1] is not None:
		child(sense, 'def', key[1])
	add_references(sense, refs)

def add_entry(div, key, record, i, params):
	typ, transliteration, pos, translation, _ = key
	entry = child(div, 'entry', type=typ)
	entry.set(XML_ID, f'l{i:03d}')
	child(child(entry, 'form', type='lemma'), 'orth', transliteration)
	child(child(entry, 'gramGrp'), 'pos', pos)
	if translation is not None:
		child(child(entry, 'sense'), 'def', translation)
	for sense, refs in sorted(record['senses'].items(), key=lambda item: tuple(v or '' for v in item[0])):
		add_sense(entry, key, sense, refs, params)
	add_references(entry, record['occurrences'])

def lemmas_to_tei_lexicon(lemmas, params):
	root = etree.Element(TEI_name('TEI'), nsmap={ None: TEI })
	desc = child(child(root, 'teiHeader'), 'fileDesc')
	child(child(desc, 'titleStmt'), 'title', f'Lexicon for {params["inscription"]}')
	child(child(desc, 'publicationStmt'), 'p', 'Unpublished.')
	child(child(desc, 'sourceDesc'), 'p', 'Generated automatically from list of words.')
	div = child(child(child(root, 'text'), 'body'), 'div', type='lexicon')
	for i, (key, record) in enumerate(sorted(lemmas.items()), start=1):
		add_entry(div, key, record, i, params)
	return etree.ElementTree(root)

def convert_to_tei_lexicon(inscription, paths):
	lemmas = collect_lemmas(paths)
	collected_lemmas = {}
	for typ in LEXICON_TYPES:
		collected_lemmas.update(lemmas[typ])
	params = { 'inscription': inscription, 'sense_id': 0 }
	return lemmas_to_tei_lexicon(collected_lemmas, params)
