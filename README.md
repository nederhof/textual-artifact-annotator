# Textual Artifact Annotator

Links areas on an artifact (image or 3D model) to parts of a text represented using TEI.

For demos, see [GitHub Pages](https://nederhof.github.io/textual-artifact-annotator/).

## Requirements
 
- Python 3.10 or later
- pip

## Install

Change to directory containing the source code:

```bash
cd src
```

Create virtual environment:

```bash
python3 -m venv .venv
```

Then on Linux or macOS:

```bash
source .venv/bin/activate
```

or on Windows (Command Prompt):
 
```cmd
.venv\Scripts\activate
```

Install the required Python packages:
 
```bash
python -m pip install -r requirements.txt
```

## Annotating an image

We assume here there is a directory containing:

- an image of a textual artifact, 
- a description of the text in `main.xml` with various high-level information,
- in file `phrases.xml`, a TEI encoding of the text divided into phrases, and optionally also into sections,
- (optionally) in file `words.xml`, a TEI encoding of the text divided into words. 

The IDs in these source files should be unique for this artifact. An example is provided in `2d/Iy`. 

Instead of one file `phrases.xml` with phrases of the text, one may in fact have several such files. Further, these files may have footnotes, possibly including hieroglyphic transcriptions, transliterations, and hyperlinks. Next to the image of the artifact, there may be further images, stored in the same directory, and linked to by `main.xml`.

For new artifacts, edit `src/main.py` to add a (short) name of the artifact and the directory that contains the source files. Assume from here that the name of the text is `Iy`, as in the provided example.

If there is hieroglyphic text, first do:

```bash
python main.py fonts Iy 
```

This creates suitable Unicode fonts, which are added to the provided directory.

Then do either:

```bash
python main.py annotate Iy phrases.xml phrases
```
 
or:

```bash
python main.py annotate Iy phrases.xml sections
```

depending on whether one wishes to link smaller areas to individual phrases in the text, or larger areas to whole sections that are named in `phrases.xml`. 

The annotation tool has its own Help page.

Then either:

```bash
python main.py annotate Iy words.xml hieroglyphic
```
 
or:

```bash
python main.py annotate Iy words.xml transliteration
```

depending on whether, during annotation, one wants to rely on the hieroglyphs or on the words in transliteration; this does not affect the final outcome. In the latter case, there is no need for `words.xml` to include the hieroglyphic transcription.

Annotation creates JSON files in subdirectory `annotations`. These JSON files link areas of the image with IDs from the TEI files.

## Preview the web page

```bash
python main.py preview Iy 
```

Use `Ctrl+C` to terminate the server.

## Compile the web page for deployment

To create a self-contained subdirectory `compiled` containing the text and its annotation ready for viewing:

```bash
python main.py compile Iy
```

Viewing is then typically done with:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

in the `compiled` directory and then opening `http://localhost:8000/` in a browser.

## Annotating, viewing, and compiling a 3D model

Exactly as above, except that there is a model in glTF format, with filename extension `.glb'.

The best results are obtained if the orientation of the model is normalized. An object such as a coffin would in the glTF format be oriented with the head in the negative Z direction, and the face looking in the positive Y direction. This is arguably counter-intuitive, but fortunately this is the orientation that results by default when axes are swapped in conversion from Blender to glTF, if in Blender the head is in in the positive Y direction and the face is looking in the positive Z direction, which seems the most natural orientation for an anthropomorphic object lying on its back being viewed from above.

## Parameters

In `main.xml` parameters may be set to determine:

- the minimum and maximum tilt for a (3D) model in the final application (defaults to twice 0 for no tilt), 
- whether a "cap" should be added to hide the inside of a (3D) model that is open from one of the sides,
- whether markers indicating text direction should be added in front of hieroglyphic transcriptions,
- whether there should be a separate section for footnotes, as opposed to footnotes appearing directly under the relevant phrases.

An example is:

```
<params tiltmin="-90" tiltmax="90" caps="-y" markers="true" notesection="false" />
```

Here `caps="-y"` means that the underside of the model is closed by a virtual screen.
