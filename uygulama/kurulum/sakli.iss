; Setup of Saklı. Built by paketle.py, needs no administrator rights.
[Setup]
AppId={{6C0B1E52-3B0C-4C0E-9C55-5A4B9F2E7D11}
AppName=Saklı
AppVersion={#Surum}
AppPublisher=Saklı
DefaultDirName={localappdata}\Programs\Sakli
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=cikti
OutputBaseFilename=Sakli-Kurulum
SetupIconFile=sakli.ico
UninstallDisplayIcon={app}\Sakli.exe
UninstallDisplayName=Saklı
WizardStyle=modern
; The models hardly get smaller, so a faster method saves minutes
Compression=lzma2/fast
CloseApplications=yes
AppMutex=SakliAcik

[Languages]
Name: "tr"; MessagesFile: "compiler:Languages\Turkish.isl"

[Tasks]
Name: "masaustu"; Description: "Masaüstüne kısayol koy"

[InstallDelete]
; an older version must not leave files behind; records are in another folder
Type: filesandordirs; Name: "{app}\_internal"

[Files]
Source: "cikti\program\Sakli\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Saklı"; Filename: "{app}\Sakli.exe"
Name: "{autodesktop}\Saklı"; Filename: "{app}\Sakli.exe"; Tasks: masaustu

[Run]
Filename: "{app}\Sakli.exe"; Description: "Saklı'yı aç"; Flags: nowait postinstall skipifsilent

[Code]
// The records stay unless the user clearly says otherwise.
procedure CurUninstallStepChanged(Adim: TUninstallStep);
var
  Klasor: String;
begin
  Klasor := ExpandConstant('{localappdata}\Sakli');
  if (Adim = usPostUninstall) and DirExists(Klasor) and not UninstallSilent then
    if MsgBox('Saklı kaldırıldı. Dosyalarınız, notlarınız ve belgeleriniz bu bilgisayarda duruyor.' + #13#10 + #13#10 + 'Onlar da silinsin mi? Silinirse geri alınamaz.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
      DelTree(Klasor, True, True, True);
end;
