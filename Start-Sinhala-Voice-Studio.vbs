Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
strCurrentDir = fso.GetParentFolderName(WScript.ScriptFullName)

' Open browser directly
WshShell.Run "cmd /c start http://localhost:3000", 0, False

' Run Node.js server silently in background with no command prompt window
WshShell.CurrentDirectory = strCurrentDir
WshShell.Run "node server/index.js", 0, False
