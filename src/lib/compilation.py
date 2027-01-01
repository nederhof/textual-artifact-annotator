import json
import shutil
from lxml import etree
from hieropy import UniFontBuilder, UniParser

from lib.extraction import convert_text_to_html, extract_hieroglyphic, Footnotes
from lib.lexicon import convert_to_html_lexicon, convert_to_html_glosses, convert_to_tei_lexicon
from lib.graphics import annotation_file, main_annotations, extract_annotations, extract_vocabulary_annotations

COMPILED_DIR = 'compiled'

def compile_inscription(inscription_path, main_tree, graphics, typ):
	compiled_dir = inscription_path / COMPILED_DIR
	compiled_dir.mkdir(exist_ok=True)
	content = expand_main(inscription_path, main_tree, graphics, typ)
	content_to_save = { key: content[key] for key in ['title', 'graphics', 'pages', 'annotations'] }
	with open(compiled_dir / 'content.json', 'w', encoding='utf-8') as f:
		json.dump(content_to_save, f, indent=4, ensure_ascii=False)
	shutil.copy(f'templates/viewing{typ}.html', compiled_dir / 'index.html')
	static_dir = compiled_dir / 'static'
	static_dir.mkdir(exist_ok=True)
	static_files = ['constants.js', 'utils.js', f'view{typ}.js', 'Viewer.js',\
					f'Viewer{typ}.js', f'ViewerApp{typ}.js', 'viewstyles.css']
	for f in static_files:
		shutil.copy(f'static/{f}', static_dir / f)
	model_dir = static_dir / 'model'
	model_dir.mkdir(exist_ok=True)
	model_files = ['BezierNode.js', 'BezierPath.js', 'Polygon.js', 'Rectangle.js', 
					'ShapeFactory.js', 'Shape.js', 'utils.js']
	if typ == '3d':
		model_files.extend(['BezierNode3d.js', 'BezierPath3d.js', 'Polygon3d.js', 'Shape3d.js', 'ShapeFactory3d.js'])
	for f in model_files:
		shutil.copy(f'static/model/{f}', model_dir / f)
	if typ == '3d':
		panel_dir = static_dir / 'panels'
		panel_dir.mkdir(exist_ok=True)
		panel_files = ['OptionPanel.js', 'TiltPanel.js']
		for f in panel_files:
			shutil.copy(f'static/panels/{f}', panel_dir / f)
	rendering_dir = static_dir / 'rendering'
	rendering_dir.mkdir(exist_ok=True)
	rendering_files = [f'HitTester{typ}.js', f'ViewerRenderer{typ}.js']
	for f in rendering_files:
		shutil.copy(f'static/rendering/{f}', rendering_dir / f)
	shutil.copy(inscription_path / graphics, compiled_dir / graphics)
	images_dir = compiled_dir / 'images'
	images_dir.mkdir(exist_ok=True)
	for image in content['images']:
		shutil.copy(inscription_path / image, images_dir / image)
	fonts_dir = compiled_dir / 'fonts'
	fonts_dir.mkdir(exist_ok=True)
	for font in ['hierofont.ttf', 'hierofont-hlr.ttf', 'hierofont-hrl.ttf']:
		font_path = inscription_path / font
		if font_path.is_file():
			shutil.copy(font_path, fonts_dir / font)

def expand_resource(inscription_path, resource, annotations, footnote_records, markers=False):
	resource_type = resource.get('type')
	resource_file = resource.get('file')
	resource_path = inscription_path / resource_file
	annotation_path = annotation_file(inscription_path, resource_file, resource_type)
	match resource_type:
		case 'sections' | 'phrases':
			expanded = convert_text_to_html(resource_path, footnote_records, resource_type, markers=markers)
			resource_annotations = extract_annotations(annotation_path)
		case 'vocabulary': 
			expanded, lemma_to_occurrences = convert_to_html_lexicon([resource_path])
			resource_annotations = extract_vocabulary_annotations(annotation_path, lemma_to_occurrences)
		case 'glosses':
			expanded = convert_to_html_glosses(resource_path)
			resource_annotations = extract_annotations(annotation_path)
	annotations.update(resource_annotations)
	for elem in expanded:
		resource.addprevious(elem)
	resource.getparent().remove(resource)
	return resource_type == 'vocabulary'

def expand_main(inscription_path, main_tree, graphics, typ):
	title = main_tree.getroot().get('title')
	params_elem = next(main_tree.iter("params"), None)
	params = dict(params_elem.attrib) if params_elem is not None else {}
	markers = params.get('markers', 'false') == 'true'
	notesection = params.get('notesection', 'false') == 'true'
	has_vocab = False
	images = []
	for img in main_tree.xpath('//img[@src]'):
		image = img.get('src')
		img.set('src', './images/' + image)
		images.append(image)
	main_id_to_annotation = main_annotations(inscription_path)
	pages = []
	page_to_annotations = {}
	for page in main_tree.xpath('//page'):
		page_id = page.get('id')
		page_title = page.get('title')
		page_to_annotations[page_id] = {}
		for focusable in page.xpath('./div[@class="focusable"]'):
			focusable_id = focusable.get('id')
			if focusable_id in main_id_to_annotation:
				page_to_annotations[page_id][focusable_id] = main_id_to_annotation[focusable_id]
		footnote_records = Footnotes(page_id, notesection)
		for resource in page.xpath('./resource[@type][@file]'):
			is_vocab = expand_resource(inscription_path, resource, page_to_annotations[page_id], footnote_records,
						markers=markers)
			has_vocab = has_vocab or is_vocab
		footnote_records.make_footnote_section(page)
		content = ''.join(etree.tostring(child, encoding='unicode') for child in page)
		pages.append({ 'id': page_id, 'title': page_title, 'content': content })
	hlr_hiero = '//*[contains(concat(" ", normalize-space(@class), " "), " hieroglyphic-hlr ")]'
	hrl_hiero = '//*[contains(concat(" ", normalize-space(@class), " "), " hieroglyphic-hrl ")]'
	hlr_fragments = [''.join(hiero.itertext()) for hiero in main_tree.xpath(hlr_hiero)]
	hrl_fragments = [''.join(hiero.itertext()) for hiero in main_tree.xpath(hrl_hiero)]
	pages.append(help_page(has_vocab, typ))
	return { 'title': title, 'graphics': graphics, 'images': images, 'params': params, \
			'pages': pages, 'annotations': page_to_annotations, \
			'hieroglyphic-hlr': hlr_fragments, 'hieroglyphic-hrl': hrl_fragments }

def compile_lexicon(inscription, inscription_path, main_tree, target_file):
	vocabularies = main_tree.xpath('//resource[@type="vocabulary"][@file]')
	resource_paths = []
	for v in vocabularies:
		resource_file = v.get('file')
		resource_paths.append(inscription_path / resource_file)
	tei_lexicon = convert_to_tei_lexicon(inscription, resource_paths)
	tei_lexicon.write(target_file, encoding="utf-8", xml_declaration=True, pretty_print=True)

def compile_fonts(inscription_path, main_tree, graphics, typ):
	hiero_all = extract_hieroglyphic(inscription_path, main_tree)
	expanded = expand_main(inscription_path, main_tree, graphics, typ)
	builder_all = UniFontBuilder()
	builder_hlr = UniFontBuilder(descent=0.2, direction='hlr')
	builder_hrl = UniFontBuilder(descent=0.2, direction='hrl')
	parser = UniParser()
	for e in hiero_all:
		builder_all.add(parser.parse(e))
	for e in expanded['hieroglyphic-hlr']:
		builder_hlr.add(parser.parse(e))
	for e in expanded['hieroglyphic-hrl']:
		builder_hrl.add(parser.parse(e))
	all_path = inscription_path / 'hierofont.ttf'
	hlr_path = inscription_path / 'hierofont-hlr.ttf'
	hrl_path = inscription_path / 'hierofont-hrl.ttf'
	builder_all.make_font(all_path)
	builder_hlr.make_font(hlr_path)
	builder_hrl.make_font(hrl_path)

def help_page(has_vocab, typ):
	return help_page_2d(has_vocab) if typ == '2d' else help_page_3d(has_vocab)

def help_page_2d(has_vocab):
	vocab_text = '''
<h2>Vocabulary</h2>
<p>
If a lemma has several occurrences in the text 
some of which are outside the currently visible part of the image, clicking the lemma repeatedly 
will let the image navigate to the respective occurrences; see then also the indicator at the bottom of the image.
</p>''' if has_vocab else ''
	content = """
<div>
<h2>Image</h2>
<ul>
<li><b>Zoom:</b> Mouse wheel or <b>&lt;</b> and <b>&gt;</b></li>
<li><b>Pan:</b> Drag with mouse or press arrow keys</li>
</ul>
<h2>Text</h2>
<ul>
<li><b>Change pages:</b> Click tabs</li>
</ul>
<h2>Image and Text</h2>
<ul>
<li><b>From image to text:</b> Click marked areas</li>
<li><b>From text to image:</b> Click text with a triangle in the margin</li>
<li><b>Change layout:</b> Drag divider between image and text</li>
</ul>""" + vocab_text + "</div>"
	return { 'id': 'help', 'title': 'Help', 'content': content }

def help_page_3d(has_vocab):
	vocab_text = '''
<h2>Vocabulary</h2>
<p>
If a lemma has several occurrences in the text 
some of which are not currently visible, clicking the lemma repeatedly 
will let the model navigate to the respective occurrences; see then also the indicator at the bottom.
</p>''' if has_vocab else ''
	content = """
<div>
<h2>Model</h2>
<ul>
<li><b>Zoom:</b> Mouse wheel or <kbd>&lt;</kbd> and <kbd>&gt;</kbd></li>
<li><b>Rotate:</b> Drag with left mouse button</li>
<li><b>Pan:</b> Drag with right mouse button or press arrow keys</li>
<li><b>Tilt:</b> Adjust the slider</li>
<li><b>Reset:</b> Press <kbd>=</kbd></li>
</ul>
<h2>Text</h2>
<ul>
<li><b>Change pages:</b> Click tabs</li>
</ul>
<h2>Model and Text</h2>
<ul>
<li><b>From model to text:</b> Click marked areas</li>
<li><b>From text to model:</b> Click text with a triangle in the margin</li>
<li><b>Change layout:</b> Drag divider between model and text</li>
</ul>""" + vocab_text + "</div>"
	return { 'id': 'help', 'title': 'Help', 'content': content }

