' Starts the taskbar strip without a console window.
here = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
CreateObject("WScript.Shell").Run "pythonw """ & here & "\strip.pyw""", 0, False
