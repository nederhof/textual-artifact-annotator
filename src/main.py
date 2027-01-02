import sys
from lxml import etree
import argparse
from pathlib import Path

from editing import create_edit_app
from previewing import create_preview_app
from lib.graphics import annotation_file
from lib.extraction import extract_graphics, extract_resources, \
		extract_commentary, extract_sections, extract_phrases, extract_words
from lib.compilation import compile_inscription, expand_main, compile_lexicon, compile_fonts

DEBUG = True
# DEBUG = False

MAIN = 'main.xml'
COMPILED_DIR = 'compiled'

# Edit this to add new annotation projects:
inscriptions = {
	'Iy': '../2d/Iy',
	'Psamtik': '../3d/Psamtik',
}
# Edit this to compile projects to custom directories:
compiled_dirs = {
	'Iy': '../docs/iy',
	'Psamtik': '../docs/psamtik',
}

def annotate_inscription(inscription_path, main_tree, graphics_path, typ, resource, unit):
	resource_path = inscription_path / resource
	match unit:
		case 'commentary':
			item_records = extract_commentary(main_tree)
		case 'sections':
			item_records = extract_sections(resource_path)
		case 'phrases':
			item_records = extract_phrases(resource_path)
		case 'hieroglyphic' | 'transliteration':
			item_records = extract_words(resource_path, unit)
	if len(item_records['items']) == 0:
		print(f'No items in {resource}', file=sys.stderr)
		exit(1)
	annotation_path = annotation_file(inscription_path, resource, unit)
	create_edit_app(inscription_path, typ, graphics_path, item_records, annotation_path, debug=DEBUG)

def preview_inscription(inscription_path, main_tree, graphics, typ):
	content = expand_main(inscription_path, main_tree, graphics, typ)
	create_preview_app(inscription_path, content, graphics, typ, debug=DEBUG)

if __name__ == '__main__':
	parser = argparse.ArgumentParser()
	parser.add_argument('command', choices=['annotate', 'preview', 'compile', 'lexicon', 'fonts'])
	parser.add_argument('inscription')
	parser.add_argument('resource', nargs='?')
	parser.add_argument('unit', nargs='?', choices=['sections', 'phrases', 'hieroglyphic', 'transliteration'])
	args = parser.parse_args()

	if args.inscription not in inscriptions:
		parser.error(f'{args.inscription} is not a listed inscription')

	inscription_path = Path(inscriptions[args.inscription])
	main_tree = etree.parse(inscription_path / MAIN)
	graphics_file, typ = extract_graphics(main_tree)
	if graphics_file is None:
		print(f'{graphics} is unsupported graphics type', file=sys.stderr)
		exit(1)
	graphics_path = inscription_path / graphics_file
	resource_files = extract_resources(main_tree)

	if args.command == 'annotate':
		if args.resource is None:
			annotate_inscription(inscription_path, main_tree, graphics_path, typ, MAIN, 'commentary')
		if args.resource not in resource_files:
			parser.error(f'{args.resource} should one of: {", ".join(resource_files)}')
		elif args.unit is None:
			parser.error(f'{args.resource} requires a unit to be specified')
		else:
			annotate_inscription(inscription_path, main_tree, graphics_path, typ, args.resource, args.unit)
	elif args.command in ['preview', 'compile']:
		if args.resource is not None:
			parser.error(f'{args.command} does not take a resource')
		match args.command:
			case 'preview':
				preview_inscription(inscription_path, main_tree, graphics_file, typ)
			case 'compile':
				compiled_dir = Path(compiled_dirs.get(args.inscription, inscription_path / COMPILED_DIR))
				compile_inscription(inscription_path, main_tree, graphics_file, typ, compiled_dir)
	elif args.command == 'lexicon':
		if args.resource is None:
			parser.error(f'{args.command} requires a resource (target file)')
		if args.unit is not None:
			parser.error(f'{args.command} does not take a unit')
		compile_lexicon(args.inscription, inscription_path, main_tree, args.resource)
	elif args.command == 'fonts':
		if args.resource is not None:
			parser.error(f'{args.command} does not take a resource')
		compile_fonts(inscription_path, main_tree, graphics_file, typ)
