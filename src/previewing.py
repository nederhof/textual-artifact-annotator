import os
import logging
import json
import webbrowser
import threading
import time
from flask import Flask, render_template, jsonify, send_file, send_from_directory, request
from waitress import serve

logging.getLogger('waitress.queue').setLevel(logging.ERROR)

def create_preview_app(inscription_path, content, graphics, graphics_type, debug=False):
	app = Flask(__name__)

	@app.route('/')
	def index():
		match graphics_type:
			case '2d': return render_template('viewing2d.html')
			case '3d': return render_template('viewing3d.html')

	@app.route(f'/{graphics}')
	def send_graphics():
		return send_file(inscription_path / graphics)

	@app.route('/content.json')
	def send_content():
		return jsonify(content)

	@app.route('/images/<path:filename>')
	def send_image(filename):
		return send_from_directory(inscription_path, filename)

	@app.route('/fonts/<path:filename>')
	def send_font(filename):
		return send_from_directory(inscription_path, filename)

	if debug:
		threading.Timer(1, lambda: webbrowser.open('http://127.0.0.1:5000')).start()
		app.run(debug=True, use_reloader=False)
	else:
		threading.Timer(1, lambda: webbrowser.open('http://127.0.0.0:8080')).start()
		serve(app, host='0.0.0.0', port=8080)
