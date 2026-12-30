import os
import logging
import json
import webbrowser
import threading
import time
from flask import Flask, render_template, jsonify, send_file, send_from_directory, request
from waitress import serve

logging.getLogger('waitress.queue').setLevel(logging.ERROR)

def create_edit_app(inscription_path, graphics_type, graphics_path, items, annotation_path, debug=False):
	app = Flask(__name__)
	save_lock = threading.Lock()
	
	@app.route('/')
	def index():
		match graphics_type:
			case '2d': return render_template('editing2d.html')
			case '3d': return render_template('editing3d.html')

	@app.route('/help')
	def help():
		match graphics_type:
			case '2d': return render_template('help2d.html')
			case '3d': return render_template('help3d.html')

	@app.route('/graphics')
	def send_graphics():
		return send_file(graphics_path)

	@app.route('/fonts/<path:filename>')
	def send_font(filename):
		return send_from_directory(inscription_path, filename)

	@app.route('/items')
	def load_items():
		return jsonify(items)

	@app.route('/annotations')
	def load_annotations():
		if not annotation_path.exists():
			return jsonify({})
		with open(annotation_path, 'r', encoding='utf-8') as f:
			return jsonify(json.load(f))
	
	@app.route('/save', methods=['POST'])
	def save_annotation():
		data = request.get_json(silent=True)
		with save_lock:
			tmp_file = annotation_path.with_suffix('.tmp')
			with open(tmp_file, 'w', encoding='utf-8') as f:
				json.dump(data, f, indent=2)
			tmp_file.replace(annotation_path)
		return jsonify({'success': True})

	@app.route('/quit', methods=['POST'])
	def quit_app():
		threading.Thread(target=delayed_exit, daemon=True).start()
		return jsonify({'success': True})

	def delayed_exit():
		with save_lock:
			time.sleep(0.5)
			os._exit(0)

	if debug:
		threading.Timer(1, lambda: webbrowser.open('http://127.0.0.1:5000')).start()
		app.run(debug=True, use_reloader=False)
	else:
		threading.Timer(1, lambda: webbrowser.open('http://127.0.0.0:8080')).start()
		serve(app, host='0.0.0.0', port=8080)
