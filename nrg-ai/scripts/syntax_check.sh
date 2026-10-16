#!/bin/zsh
# JavaScriptCore syntax check that reads the file from disk (no ARG_MAX limit). Usage: syntax_check.sh <file.js>
F="${1:?file}"
osascript -l JavaScript -e "
ObjC.import('Foundation');
var p = $(python3 -c 'import json,sys;print(json.dumps(sys.argv[1]))' "$F");
var src = ObjC.unwrap(\$.NSString.stringWithContentsOfFileEncodingError(p, 4, null));
try { eval('(function(){ ' + src.replace(/export default/, 'var __d__ =') + ' })'); 'SYNTAX OK' } catch (e) { 'SYNTAX ERROR: ' + e + (e.line ? ' line ' + e.line : '') }"
