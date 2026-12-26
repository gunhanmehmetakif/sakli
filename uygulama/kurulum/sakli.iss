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
Source: "sakli.ico"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\Saklı"; Filename: "{app}\Sakli.exe"; AppUserModelID: "Ybs.Sakli"
Name: "{autodesktop}\Saklı"; Filename: "{app}\Sakli.exe"; AppUserModelID: "Ybs.Sakli"; Tasks: masaustu

[Registry]
; the name and picture of the notifications
Root: HKCU; Subkey: "Software\Classes\AppUserModelId\Ybs.Sakli"; ValueType: string; ValueName: "DisplayName"; ValueData: "Saklı"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\AppUserModelId\Ybs.Sakli"; ValueType: string; ValueName: "IconUri"; ValueData: "{app}\sakli.ico"
; a click on a notification opens sakli:
Root: HKCU; Subkey: "Software\Classes\sakli"; ValueType: string; ValueData: "URL:Saklı"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\sakli"; ValueType: string; ValueName: "URL Protocol"; ValueData: ""
Root: HKCU; Subkey: "Software\Classes\sakli\shell\open\command"; ValueType: string; ValueData: """{app}\Sakli.exe"" ""%1"""

[UninstallRun]
; the reminder task that the program creates (hatirlatici.py)
Filename: "{sys}\schtasks.exe"; Parameters: "/Delete /TN ""Sakli\Hatirlat"" /F"; Flags: runhidden; RunOnceId: "HatirlatSil"

[Run]
Filename: "{app}\Sakli.exe"; Description: "Saklı'yı aç"; Flags: nowait postinstall skipifsilent

[Code]
// The hidden texts are in ProgramData; its folder name is written in yer.json of the records.
function BeyinKlasoru(Klasor: String): String;
var
  Icerik: AnsiString;
  Ad: String;
  Yer: Integer;
begin
  Result := '';
  if not LoadStringFromFile(Klasor + '\kayit\yer.json', Icerik) then
    if not LoadStringFromFile(Klasor + '\kayit_yedek\yer.json', Icerik) then
      exit;
  Yer := Pos('Sakli_', String(Icerik));
  if Yer = 0 then
    exit;
  Ad := Copy(String(Icerik), Yer, 14);  // Sakli_ and 8 letters
  if (Length(Ad) = 14) and (Pos('"', Ad) = 0) then
    Result := ExpandConstant('{commonappdata}\') + Ad;
end;

// The records stay unless the user clearly says otherwise.
procedure CurUninstallStepChanged(Adim: TUninstallStep);
var
  Klasor, Beyin: String;
begin
  Klasor := ExpandConstant('{localappdata}\Sakli');
  if (Adim = usPostUninstall) and DirExists(Klasor) and not UninstallSilent then
    if MsgBox('Saklı kaldırıldı. Dosyalarınız, notlarınız ve belgeleriniz bu bilgisayarda duruyor.' + #13#10 + #13#10 + 'Onlar da silinsin mi? Silinirse geri alınamaz.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
    begin
      Beyin := BeyinKlasoru(Klasor);  // read before the records are gone
      if Beyin <> '' then
        DelTree(Beyin, True, True, True);
      DelTree(Klasor, True, True, True);
    end;
end;
