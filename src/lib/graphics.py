import json
from pathlib import Path

ANNOTATIONS = 'annotations'

def annotation_file(inscription_path, resource, unit):
	d = inscription_path / ANNOTATIONS
	d.mkdir(exist_ok=True)
	if unit in ['commentary', 'hieroglyphic', 'transliteration', 'vocabulary', 'glosses']:
		file = f'{Path(resource).with_suffix("")}.json'
	else:
		file = f'{Path(resource).with_suffix("")}_{unit}.json'
	return d / file

def main_annotations(inscription_path):
	file = annotation_file(inscription_path, 'main.xml', 'commentary')
	return extract_annotations(file)

def extract_annotations(file):
	try:
		with open(file, 'r', encoding='utf-8') as f:
			data = json.load(f)
	except FileNotFoundError:
		return {}
	id_to_shapess = {}
	for iden in data['idAndShapes']:
		id_to_shapess[iden['id']] = [iden['shapes']]
	return id_to_shapess

def extract_vocabulary_annotations(file, lemma_to_occurrences):
	try:
		with open(file, 'r', encoding='utf-8') as f:
			data = json.load(f)
	except FileNotFoundError:
		return {}
	id_shapes = { iden['id']: iden['shapes'] for iden in data['idAndShapes'] }
	id_to_shapess = {}
	for lemma, occurrences in lemma_to_occurrences.items():
		id_to_shapess[lemma] = [id_shapes[occ] for occ in occurrences if len(id_shapes[occ]) > 0]
	return id_to_shapess
