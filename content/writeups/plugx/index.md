---
title: "Analyse statique et dynamique d'un malware : Malops - PlugX"
date: 2026-12-23
draft: true
tags: ["Malops", "Malware Analysis"]
categories: ["medium"]
summary: "Analyse statique et dynamique d'un malware en 3 stages - Write-Up d'un challenge réaliste sur la plateforme Malops. Challenge écrit par : "
---

Dans ce Write-Up, je vous présente dans le détail, l'analyse d'un malware sur le système d'exploitation Windows. Ceci me parrait une bonne entrée en matière pour comprendre l'analyse de malware à la main, sans l'utilisation d'outils automatisés. 

Ce challenge est composé de 18 questions permettant de comprendre la charge malveillant d'un fichier `lnk`.  

## 1
```
What is the actual file extension of the provided malware sample?
```

Nous avons 2 fichiers :
* Tin_buo??n_PG?_Co?ng_ty.pdf.zip
* Tin_buo??n_PG?_Co?ng_ty.lnk

Après plusieurs essaies, on se rend très vite compte que le dossier compréssé ne donne rien. Mais nous voyons également ce fichier: 

![](images/pasted-image-20261114155906.png)

On voit que le sample est un fichier `lnk`, c'est un fichier utilisé par les système d'exploitation Windows, qui est relié à un exécutable, un autre fichier ou une commande. 

Du peu que nous pouvons en voir en regardant le dump hexadecimal du fichiers:
![](images/pasted-image-20261207203205.png)

Celui-ci semble être relié à une commande d'après l'utilisation de `cmd.exe`.

### Réponse
```
lnk
```

## 2 
```
Which PowerShell flag is used by the attacker to ensure the console window remains hidden from the user during execution?
```

Ici nous allons utiliser l'outil `LECmd.exe` de la suite [Eric Zimmerman's Tools](https://ericzimmerman.github.io/), seulement disponible sur les systèmes d'exploitation Windows. 
Il permet d'avoir plus d'informations sur les fichier `lnk`, notamment dans notre cas pour avoir la commande précise exécutée.

![](images/pasted-image-20261207203524.png)

Ici nous pouvons voir que ce programme exécute, depuis `cmd.exe`, une longue commande Powershell avec 2 paramètres :
  
![](images/pasted-image-20261114160544.png)

### Réponse
```
-W h
```
## 3 
```
The script searches the user's home directory for a specific ZIP archive using a wildcard mask. What is the exact mask used?
```

On repère assez rapidement le fichier compressé, le caractère `?` est utilisé pour remplacer n'importe quel caractère:

![](images/pasted-image-20261114160710.png)

Cela permet d'avoir des noms de fichiers différents pour chaque victimes, et donc rendre la recherche de ce fichier plus complexe.

### Réponse
```
Tin_buo??n_PG?_Co?ng_ty.pdf.zip
```
## 4 
```
The malicious payload is embedded within another file. At what byte offset does the extraction of this payload begin?
```
J'ai isolé la commande `cmd` exécutée, pour pouvoir l'analyser plus simplement : 

![](images/pasted-image-20261114161746.png)

Même si on sait lire le Powershell, il n'est pas simple de comprendre ce code. 

On peut commencer à remplacer certains noms de variables pour s'y retrouver.
On repère notamment la variable `$rslf = 995;` qui est ensuite utilisée comme point de repère pour aller chercher du contenu :

![alt text](images/image.png)

On en déduit que cette variable correspond à l'offset du début du payload malveillant :

![](images/pasted-image-20261114161938.png)
### Réponse
```
975
```

## 5 
```
How many bytes of data are extracted from the source file to create the stage-2 payload?
```

Depuis l'information précédente, on sait à quel offset la charge malveillante commence, on regarde simplement combien de bytes sont précisés dans la commande : 

![](images/pasted-image-20261114162027.png)

### Réponse
```
7726592
```
## 6 
```
After the archive is extracted using the 'tar' command, which specific directory is created to house the payload?
```

À la fin de cette commande, juste après l'utilisation de `tar`, pour extraire depis une archive compressée, est lancé un executable se trouvant dans un dossier suivant :

![](images/pasted-image-20261114162105.png)

### Réponse
```
IFIR-7R-I2R8
```
## 7 
```
To evade detection, the attacker uses a legitimate, digitally signed binary. What is the filename of this executable?
```

On a également le nom de l'exécutable : 

![](images/pasted-image-20261114162105.png)

Pour ne pas se faire détecter, il imite le nom d'un Updater du software connu : `Foxit Reader`.

### Réponse

```
FoxitUpdater.exe
```

## 8 
```
What DLL does FoxitUpdater.exe dynamically load from the 'plugins' directory?
```


On doit alors extraire, depuis le fichier lien, l'executable comprenantla charge utile du malware : `FoxItUpdater.exe`.

Pour cela, nous devons faire exactement ce que fais la commande malveillante. 

Pour ne pas se faire infecter, pour le moment nous pouvons n'allons pas simplement lancer le fichier `lnk`: 
On peut voir qu'à l'offset 975, nous avons bien le début du dossier trouvé plus tôt.
![](images/pasted-image-20261207205842.png)

L'extraction de l'archive se fait de la manière suivante:

```bash
xxd -p -s 975 -l 7727566 Tin_buồn_PGĐ_Công_ty.pdf.zip | xxd -r -p > aqdk.cp
```

* `xxd -p -s 975 -l 7727566 Tin_buồn_PGĐ_Công_ty.pdf.zip` permet de ne garder qu'une partie du fichier: de l'octet 975 au 7727566, d'après les calculs que nous avons fais plus tôt:
	* Sachant que la commande extrait à partir de l'offset 975 sur (7726592-1) octets alors: `975 + 7726592 - 1 =  7727566`.
* `| xxd -r -p > aqdk.cp` : 
	* `|` est précisé pour prendre la sortie de la commmande précédente.
	* `xxd -r -p > aqdk.cp` permet de transformer cette sortie en binaire pour la mettre dans notre archive compréssée `aqdk.cp`, on utilise le même nom que celui dans le commande Powershell. 

Après décompression, on a un dossier `plugins` et l'exécutable `FoxitUpdater.exe` :
![](images/pasted-image-20261207210031.png)

Dans ce dossier se trouve notamment une librairie :
![](images/pasted-image-20261115111645.png)

### Réponse

```
phc.dll
```

## 9
```
Which exported function from phc.dll is used by the malware during execution?
```

Nous pouvons alors commencer à comprendre comment marche l'exécutable lancé par le lien, en faisant du reverse !  
### Parenthèse sur les outils de décompilation
Nous allons maintenant utiliser deux outils pour continuer: IDA et Binary Ninja qui sont deux décompilateur.
Ils permettent de lire du code déjà compilé, comme un exécutable ou une librairie (dll). Ils sont souvent comparés, mais je trouve des points positifs dans les deux, c'est pourquoi il m'arrive de travailler sur les deux en fonction de ce que je cherche. 

Au delà d'avoir des fonctionnalités différentes, le décompilateur n'est pas le même pour les deux, voici leur documentations pour aller plus loin : 
- Pour IDA: [_Hex-Rays Decompiler_](https://hex-rays.com/decompiler)
- Pour Binja:[ _Binary Ninja Decompiler_](https://docs.binary.ninja/getting-started.html)

Pour les comparer, vous pouvez notamment utiliser[ _dogbolt_](https://github.com/decompiler-explorer/decompiler-explorer): 
![](images/pasted-image-20261207211003.png)

### Ça décompile ! 

Comme nous avons de la chance, dans les strings de l'exécutable, nous trouvons la chaîne de caractère correspondant à la `dll` trouvée plus tôt, qui est déclarée ici :

![](images/pasted-image-20261115113900.png)

On peut alors regarder les appels à cette chaîne de caractère:

![](images/pasted-image-20261115113932.png)

On peut voir ici que la librairie est utilisé pour appeler les fonction suivante à l'aide de l'API (une fonction native de Windows) `GetProcAdress`, qui retourne la fonction se trouvant à l'endroit spécifié dans la dll.
![](images/pasted-image-20261207213829.png)

La réponse est la première fonction utilisée.
### Réponse
```
CreateCheckLicense
```

## 10 
```
The malware implements a computationally intensive loop to stall execution. Which MITRE ATT&CK technique ID describes this behavior?
```
En faisant un peu de recherche:
![](images/pasted-image-20261207213929.png)
### Réponse
```
T1678
```
## 11 TODO
```
Which file is used as the encrypted container for the Stage-3 payload?
```

Nous allons rentrer dans la DLL, car le reste du code de l'exécutable ne semble plus être très intéressant. 
En utilisant Binary Ninja, dans les strings on peut voir la chaîne de caractère :
![](images/pasted-image-20261207214647.png)

Celle-ci est utilisée ici :
![](images/pasted-image-20261207214927.png)

Le retour de cette fonction est utilisé comme fonction quelque ligne plus bas: 
![](images/pasted-image-20261207215030.png)
Cette fonction semble être `NtCreateFile`, permettant de créer un fichier pour le charger et l'utiliser de manière furtive, ce qui est étrange au vu de l'extension `xml`.
On en déduit que cela pourrait être le 3ème stage.

### Réponse
```
phc.xml
```

## 12
```
What is the address of the API hash resolver function?
```

Un résolveur d'API par hash parcourt les exports des DLL chargées, hache chaque nom de fonction et le compare à une constante, pour ne jamais faire apparaître le nom de l'API en clair. On le reconnaît à ses paramètres (des constantes de 32 bits) et au fait qu'il est appelé de nombreuses fois.

La fonction `0x1000133c` correspond à ce profil :
- elle parcourt le PEB (`Ldr->InMemoryOrderModuleList`) pour énumérer les DLL chargées ;
- elle hache le nom de chaque DLL (ROL 6 + addition, en majuscules) et le compare au premier hash ;
- elle parcourt la table d'exports de la DLL trouvée et compare le hash de chaque nom au second hash ;
- elle renvoie l'adresse de la fonction correspondante.

Elle est également beaucoup appelée, comme le montrent les références :
![](images/pasted-image-20261117212815.png)

En réimplémentant l'algorithme, exemple dans le code décompilé :

| Hash DLL | Hash fonction | API |
|---|---|---|
| `0x4d0ba79f` | `0x972fbca7` | `ntdll.dll!NtCreateFile` |
| `0x578b6d49` | `0x54346190` | `kernel32.dll!Sleep` |


Maintenant que l'on a compris comment marchait le hash resolver, on peut mieux comprendre le code: 

```c
// toutes les API sont résolues par hash via hash_resolver (0x1000133c)

status = NtCreateFile(&hFile, FILE_GENERIC_READ, "phc.xml", FILE_OPEN);

if (status != STATUS_OBJECT_NAME_NOT_FOUND) {

    // 1. Lire phc.xml en mémoire
    phc_size   = NtQueryInformationFile(hFile, FileStandardInformation).EndOfFile;
    phc_buffer = VirtualAlloc(NULL, phc_size, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
    status     = NtReadFile(hFile, phc_buffer, phc_size);

    if (status == STATUS_SUCCESS && phc_size >= 1000) {

        // 2. Rendre le buffer exécutable
        NtProtectVirtualMemory(processus_courant, phc_buffer, phc_size,
                               PAGE_EXECUTE_READWRITE);

        // 3. Enregistrer le shellcode comme callback d'un événement
        hEvent = CreateEventW(NULL, FALSE, FALSE, NULL);

        if (hEvent != NULL) {
            RtlRegisterWait(&hWait, hEvent, phc_buffer, NULL,
                            INFINITE, WT_EXECUTEONLYONCE);
            Sleep(500);

            // 4. Déclencher l'exécution du shellcode
            if (SetEvent(hEvent)) {
                Sleep(800);

                // 5. Nettoyer et garder le processus en vie
                if (hWait != NULL)
                    RtlDeregisterWait(hWait);

                while (true)
                    Sleep(1000);
            }
        }
    }
}
```

### Réponse
```
0x1000133c
```
## 13 et 14
```
Which bitwise operation is used to decrypt the Stage-3 payload?
What is the decryption key used for the Stage-3 payload? (hex)
```

On peut essayer de regarder le code, mais vu la taille des fonctions, il n'y aurait-il pas une meilleure façon de faire ?

En regardant phc.xml on peut voir beaucoup de `0xb5` (hexa). Puisque nous essayons de chercher du code dans ce fichier, il est fort probable que ce soit également une dll ou un exécutable et donc qu'il y est potentiellement beaucoup d'octet à `0x00`.

![](images/pasted-image-20261117220300.png)

On sait que `N XOR N` donne forcément `0x00`, on peut alors tester d'utiliser un XOR sur tous le fichier par `0xb5` pour voir si cela nous donne quelque chose. 

```bash
❯ xxd -p -c 1 Plugx/IFIR-7R-I2R8/plugins/phc.xml | awk 'BEGIN { k=b5 } { printf "%02x", strtonum("0x"$1) ^ k }' | xxd -r -p > Plugx/IFIR-7R-I2R8/plugins/phc.xml.xor
```

On peut voir que le magic byte (la signature de début de fichier) d'un PE (Portable Executable), `MZ`, se trouve un peu plus loin dans le fichier : 
![](images/pasted-image-20261117220403.png)

On peut alors enlever les 12 (`0xc` en hexa) premier octets :
```bash
tail -c +$((0xc + 1)) Plugx/IFIR-7R-I2R8/plugins/phc.xml.xor > Plugx/IFIR-7R-I2R8/plugins/phc.xml.xor.exe
```

Nous avons bien un fichier `PE32`, qui est donc du code compilé :

![](images/pasted-image-20261117220443.png)

### Réponse
Opération utilisée:
```
XOR
```
Clé utilisée: 
```
0xB5
```
## 15 
```
Which Windows API is used by the malware to dynamically resolve additional API functions?
```
En observant une des fonctions appelées dans le main on tombe sur ce genre de code:

![](images/pasted-image-20261208181633.png)

On peut voir que le code va chercher des chaîne de caractères, qui , déoffusquées, ont des noms d'API (ici en commentaire). Nous pouvons les déchiffrer avec le code suivant:

```python
def decode_qword_xor(raw: bytes, qword_key: int) -> str:  
   buf = bytearray(raw)  
   key_bytes = qword_key.to_bytes(8, byteorder="little")  
   for j in range(8):  
       if 1 + j < len(buf):  
           buf[1 + j] ^= key_bytes[j]  
   return buf.decode("latin-1")
```

Ces noms de fonction, sont tous passés en paramètre de la même fonction que j'ai renommée `load_api`: 
![](images/pasted-image-20261208181830.png)

On peut voir ici que le programme utilise `GetProcAddress`. 
Cette fonction "récupère l’adresse d’une fonction exportée" ([documentation Windows](https://learn.microsoft.com/en-us/windows/win32/api/libloaderapi/nf-libloaderapi-getprocaddress)) dans un bibliothèque spécifiée et permet donc de résoudre dynamiquement les fonctions des librairies.

### Réponse
```
GetProcAddress
```
## 16
```
 The malware ensures persistence by modifying the Windows Registry. Identify the full registry key path and the specific value name created. 
```

Dans ce 3ème stage du malware, nous avons pu voir que toutes les chaîne de caractères sont offusquées et plus ou moins simple à déchiffrer. 
C'est pourquoi l'analyse statique n'est pas souvent le plus optimisée pour ce genre d'investigation. Il faut alors utilisé des outils d'analyse dynamique tels de _x32dbg_. 
### Parenthèse sur l'analyse dynamique
#### Pourquoi ne pas le faire statiquement ?
Techniquement, ce serait possible pour certains cas de faire seulement de l'analyse du code désassemblé (statique), mais il arrive que ce soit plus rapide d'utiliser l'analyse dynamique.
Le but de l'analyse dynamique et de lancer le code que l'on analyse pour mettre des _breakpoints_ (ou points de pause) pour avoir un aperçu des valeurs utilisées (et dans notre cas, déoffusquées surtout).

#### ATTENTION 
Le fait de lancer le malware sur votre machine fait qu'elle est par défaut totalement compromises ! 
Il existe alors des techniques pour analyser en se protégeant, voici quelques conseils :
- Utiliser une machine virtuelle
- Démarrer cette VM avec un hyperviseur **à jour** (QEMU, VMware, VirtualBox...)
	- Si il ne l'est pas, des vulnérabilités peuvent être trouvées et exploitées pour contaminer tout le système hôte 
	- Utiliser des OS différents peut être 
- Ne pas connecter la machine à Internet
	- Il est tout de même possible d'analyser les requêtes envoyées et falsifier un réseau en utilisant des outils comme [FakeNet](https://github.com/mandiant/flare-fakenet-ng) 

Tout cela n'est pas sans contre-partie, les développeurs derrières ces Malwares utilisent des méthode dites d'Anti-VM et analyse bien votre machine pour détecter si elle est virtuelle.
Pour ce protéger de cela vous pouvez utiliser des outils comme :
-  Détecteur de VM:
	- [Pafish](https://github.com/a0rtega/pafish): Donne rapidement une conclusion sur la détection d'une VM
	- [al-khaser](https://github.com/ayoubfaouzi/al-khaser), toujours maintenu et allant plus loin dans son raisonnement
- Modification du binaire de votre hyperviseur :
	- [VMHide par Eric Parker](https://github.com/atericparker/VMHide) pour QEMU
	- ...
- Utiliser une machine faite pour ! 

Dans mon cas, j'utilise un QEMU à jour, modifié avec VMHide.
Si je fais de l'analyse de malware récent, j'utilises une VM dans un réseau isolé fait pour cela ou une machine physique totalement isolée.
### Reprenons

On utilise ici les outils [x64dbg](https://x64dbg.com/), qui existe pour les architectures 32 et 64 bits.
C'est un debuggeur assez simple à prendre en main, nous allons le détailler petit à petit. 

Nous devons d'abord trouver le point d'entrée de la librairie que nous sommes en train d'analyser (déchiffrée depuis phc.xml), du fait qu'elle est offusqué de base.
Nous voyons l'appel de cette fonction au tout début de la fonction principale `Main`: 
![](images/pasted-image-20261208190727.png)

On peut alors, sur x32dbg (car c'est un executable en 32 bits), mettre un point d'arrêt sur cette fonction.

![](images/pasted-image-20261208193009.png)

En regardant la pile d'appel (au dessus), on tombe rapidement à un endroit qui n'a p'as de fichier propre, en cliquant dessus, on est alors transporté dans le code déxorer et décompilé de la librarie du stage 3.

![](images/pasted-image-20261208192949.png)

On peut alors, en remontant tout en haut de la décompilation, avoir l'information d'où se trouve la base de notre librarie. 
![](images/pasted-image-20261208193100.png)
Cela est utile pour une chose, nous pourrons, dans dans Binary Ninja, ou IDA, _rebase_ le binaire, c'est à dire modifier l'adresse de base. 

![](images/pasted-image-20261208193212.png)

On peut voir que l'appel à la fonction `DisableThreadLibraryCalls` se trouve au même endroit sur x32dbg et BinaryNinja : 
- x32dbg:
![](images/pasted-image-20261208193415.png)
- Binja:
![](images/pasted-image-20261208193519.png)

On a les mêmes instructions, aux mêmes adresses du binaire entre Binary Ninja et x32dbg, cela nous permettra de mettre des points d'arrêts aux endroits critiques.
Pour cette question, aucune fonction manipulant des registres est utilisée, c'est pourquoi nous devons rechercher dans les longues chaînes de caractères chiffrées et voir comment ells sont utilisées. 
Comme ici:
![](images/pasted-image-20261208195445.png)

Elle est ensuite utilisée dans une fonction qui prend en paramètre une zone précise:

![](images/pasted-image-20261208195523.png)

en mettant un breakpoint à cette adresse:
```bash
bp 033f2058
```

On trouve rapidement les chaîne de caractères qui nous importe:

![](images/pasted-image-20261208195708.png)

Le malware ouvre le registre permettant de lancer des applications à chaque lancement de session: `HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run`, et y place l'éxecutable comme moyen de persistance.
### Réponse 

```text
HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run, Foxit Updater
```

## 17
```text
Which Windows API does the malware use to establish a connection to the C2 server?
```

En déchiffrant les différentes chaînes de caractères, on trouve petit à petit toutes les API utilisées: 
![](images/pasted-image-20261207114030.png)

Et notamment:
![](images/pasted-image-20261207124855.png)
Qui permet de se connecter au port http d'un nom de domaine. 
### Réponse
```
WinHttpConnect
```
## 18 
```
What is the C2 server used by the malware?
```

La précédente API retrouvée, étant appelée avec une chaîne de caractère, de base vide, peut être retrouvée avec l'analyse dynamique.

On met alors un _breakpoint_ sur l'adresse de l'appel de cette fonction et on continue l'exécution : 

![](images/pasted-image-20261207125053.png)

On a alors le nom de domaine dans le registre `eax`:

### Réponse
```
autodealersflorida.com
```
