---
title: "Analyse statique et dynamique d'un malware : Malops - PlugX"
date: 2026-12-23
draft: true
tags: ["Malops", "Malware Analysis"]
categories: ["medium"]
summary: "Analyse statique et dynamique d'un malware en 3 stages - Write-Up d'un challenge réaliste sur la plateforme Malops. Challenge écrit par : Leonard Gudovich"
---

Dans ce Write-Up, je vous présente en détail l'analyse d'un malware ciblant Windows. Cela me paraît une bonne entrée en matière pour comprendre l'analyse de malware à la main, sans l'utilisation de sandbox (c'est un sujet que je pourrai aborder dans un autre article).

Ce challenge est composé de 18 questions permettant de comprendre la charge malveillante d'un fichier `lnk`.

## 1
```
What is the actual file extension of the provided malware sample?
```

Nous avons 2 fichiers :
* Tin_buo??n_PG?_Co?ng_ty.pdf.zip
* Tin_buo??n_PG?_Co?ng_ty.lnk

Après plusieurs essais, on se rend très vite compte que l'archive compressée ne donne rien. Mais nous voyons également ce fichier :
<!-- REVIEW: "essaies" -> "essais" ; "le dossier compréssé" -> "l'archive compressée" (c'est un fichier, pas un dossier ; et pas d'accent sur "compressé"). -->

![](images/pasted-image-20261114155906.png)

On voit que le sample est un fichier `lnk` (un raccourci Windows, format *Shell Link*), qui pointe vers un exécutable, un autre fichier ou une commande. Le nom se termine par `.pdf.lnk` : Windows masque toujours l'extension `.lnk`, même quand l'affichage des extensions est activé, la victime ne voit donc que `....pdf`.

Du peu que nous pouvons en voir en regardant le dump hexadécimal du fichier :
![](images/pasted-image-20261207203205.png)

Celui-ci semble être relié à une commande, d'après l'utilisation de `cmd.exe`.

### Réponse
```
lnk
```

## 2
```
Which PowerShell flag is used by the attacker to ensure the console window remains hidden from the user during execution?
```

Ici nous allons utiliser l'outil `LECmd.exe` de la suite [Eric Zimmerman's Tools](https://ericzimmerman.github.io/), tous disponible sur Windows.
Il permet d'avoir plus d'informations sur les fichiers `lnk`, notamment dans notre cas pour avoir la commande précise exécutée.

![](images/pasted-image-20261207203524.png)

Ici nous pouvons voir que ce raccourci exécute, via `cmd.exe /c`, une longue commande PowerShell précédée du paramètre `-W h` :

![](images/pasted-image-20261114160544.png)

`-W h` est la forme abrégée de `-WindowStyle Hidden` : PowerShell accepte les noms de paramètres et les valeurs tronqués tant qu'ils ne sont pas ambigus.

### Réponse
```
-W h
```
## 3
```
The script searches the user's home directory for a specific ZIP archive using a wildcard mask. What is the exact mask used?
```

On repère assez rapidement le fichier compressé ; le caractère `?` est utilisé pour remplacer n'importe quel caractère (un seul) :

![](images/pasted-image-20261114160710.png)

Le vrai nom du fichier est en vietnamien (`Tin_buồn_PGĐ_Công_ty`), avec des caractères accentués. Les `?` remplacent ces caractères pour que la recherche fonctionne quel que soit l'encodage de la ligne de commande (on le voit dans le `dir` de la question 1 : `buo╠B╠An`, le `ồ` est stocké comme un `o` suivi de deux diacritiques, d'où `buo??n`).

### Réponse
```
Tin_buo??n_PG?_Co?ng_ty.pdf.zip
```
## 4
```
The malicious payload is embedded within another file. At what byte offset does the extraction of this payload begin?
```
J'ai isolé la commande PowerShell exécutée, pour pouvoir l'analyser plus simplement :
<!-- REVIEW: c'est la commande PowerShell (passée à cmd), pas "la commande cmd". Sur la capture ci-dessous il y a un artefact de copier-coller : "OpenReAd($kbon$kbonww)" au lieu de "OpenReAd($kbonw)" ; à refaire si possible. -->

![](images/pasted-image-20261114161746.png)

Même si on sait lire le PowerShell, il n'est pas simple de comprendre ce code.

On repère notamment la variable `$rslf = 975;` qui est ensuite utilisée comme point de repère pour aller chercher du contenu dans le fichier lu (`$obbqvvv`) :
<!-- REVIEW (ERREUR) : le texte disait "$rslf = 995" alors que la capture et la réponse disent 975. -->

![alt text](images/image.png)

On peut commencer à remplacer certains noms de variables pour s'y retrouver, ici `$rslf` devient `$startByte` :

![](images/pasted-image-20261114161914.png)
<!-- REVIEW (image) : cette capture (renommage rslf -> startByte) existait dans images/ mais n'était pas utilisée. Or les captures suivantes montrent "$startByte" sans que le lecteur sache d'où ça vient. Je l'ai placée ici, et j'ai inversé l'ordre des deux phrases ("on repère $rslf" puis "on la renomme") pour coller aux images. Le "alt text" de image.png est aussi à remplir ou retirer. -->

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

Depuis l'information précédente, on sait à quel offset la charge malveillante commence ; on regarde simplement combien d'octets sont précisés dans la commande. La plage PowerShell `$startByte..(7726592+$startByte-1)` est inclusive : elle contient exactement 7726592 octets.

![](images/pasted-image-20261114162027.png)
<!-- REVIEW: petite précision sur la plage inclusive, utile pour la question 8 où le calcul est faux. -->

### Réponse
```
7726592
```
## 6
```
After the archive is extracted using the 'tar' command, which specific directory is created to house the payload?
```

À la fin de cette commande, juste après l'utilisation de `tar` pour extraire l'archive, un exécutable est lancé depuis le dossier suivant :
<!-- REVIEW: "depis" -> "depuis" ; tournure de phrase. -->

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
<!-- REVIEW (image) : c'est exactement la même capture qu'en question 6. Tu peux la garder, ou faire deux crops (un sur le dossier, un sur le .exe). -->

Il ne s'agit pas d'une imitation : c'est le **vrai** `FoxitUpdater.exe` de l'éditeur Foxit, signé numériquement. L'attaquant s'en sert pour charger une DLL malveillante placée à côté de lui (*DLL side-loading*, MITRE T1574.002) : c'est un processus de confiance qui exécute le code malveillant.
<!-- REVIEW (ERREUR technique) : "il imite le nom d'un Updater" contredit la question ("legitimate, digitally signed binary"). Le binaire est légitime ; la charge malveillante est dans phc.dll (question 8). -->

### Réponse

```
FoxitUpdater.exe
```

## 8
```
What DLL does FoxitUpdater.exe dynamically load from the 'plugins' directory?
```


On doit alors extraire de l'archive `.pdf.zip` le contenu déposé par la commande : `FoxitUpdater.exe` et ses dépendances.
<!-- REVIEW: l'extraction se fait depuis le .pdf.zip et pas "depuis le fichier lien". Et FoxitUpdater.exe ne "comprend" pas la charge utile (cf. Q7), il la charge. "comprenantla" (espace manquant), "FoxItUpdater" (casse). -->

Pour cela, nous devons faire exactement ce que fait la commande malveillante, mais sans lancer le fichier `lnk`, pour ne pas nous infecter.
<!-- REVIEW: "fais" -> "fait" ; "pour le moment nous pouvons n'allons pas simplement lancer" : phrase cassée. -->

On peut voir qu'à l'offset 975 se trouve bien le début de l'archive `tar` (son premier en-tête contient le nom du dossier trouvé plus tôt) :
![](images/pasted-image-20261207205842.png)

L'extraction de l'archive se fait de la manière suivante :

```bash
xxd -p -s 975 -l 7726592 Tin_buồn_PGĐ_Công_ty.pdf.zip | xxd -r -p > aqdk.cp
```
<!-- REVIEW (ERREUR technique) : l'option -l de xxd est une LONGUEUR, pas un offset de fin. "-l 7727566" lit 7727566 octets à partir de 975 (soit ~1000 octets de trop ; tar ignore ce qui dépasse, c'est pour ça que ça a marché). La bonne valeur est -l 7726592. Note : la capture juste au-dessus montre encore "-l 7727566", à refaire ou à laisser en précisant. -->

* `xxd -p -s 975 -l 7726592 Tin_buồn_PGĐ_Công_ty.pdf.zip` ne garde qu'une partie du fichier : 7726592 octets à partir de l'offset 975, soit de l'octet 975 à l'octet 7727566 inclus (`975 + 7726592 - 1 = 7727566`), exactement comme la plage PowerShell `$startByte..(7726592+$startByte-1)`.
* `| xxd -r -p > aqdk.cp` :
	* `|` envoie la sortie de la commande précédente à la suivante.
	* `xxd -r -p > aqdk.cp` retransforme cette sortie hexadécimale en binaire et l'écrit dans l'archive `aqdk.cp` ; on utilise le même nom que dans la commande PowerShell.
<!-- REVIEW: "(7726592-1) octets" était faux (c'est 7726592 octets, c'est l'offset de FIN qui a un -1). "commmande", "compréssée", "le commande" -> "la commande", "nous avons fais" -> "faits". -->

Après extraction (`tar xf`), on a un dossier `plugins` et l'exécutable `FoxitUpdater.exe` :
![](images/pasted-image-20261207210031.png)
<!-- REVIEW: c'est un tar, pas une "décompression" à proprement parler (tar xf sans z). Détail. -->

Dans ce dossier se trouve notamment une bibliothèque :
![](images/pasted-image-20261115111645.png)

### Réponse

```
phc.dll
```

## 9
```
Which exported function from phc.dll is used by the malware during execution?
```

Nous pouvons alors commencer à comprendre comment fonctionne l'exécutable lancé par le lien, en faisant du reverse !
### Parenthèse sur les outils de décompilation
Nous allons maintenant utiliser deux outils pour continuer : IDA et Binary Ninja, qui sont deux décompilateurs.
Ils permettent de lire du code déjà compilé, comme un exécutable ou une bibliothèque (DLL). Ils sont souvent comparés, mais je trouve des points positifs aux deux, c'est pourquoi il m'arrive de travailler avec les deux en fonction de ce que je cherche.
<!-- REVIEW: "deux décompilateur" -> "décompilateurs". IDA et Binja sont plutôt des désassembleurs avec un décompilateur intégré, à nuancer si tu veux être précis. -->

Au-delà d'avoir des fonctionnalités différentes, le décompilateur n'est pas le même pour les deux ; voici leurs documentations pour aller plus loin :
- Pour IDA : [_Hex-Rays Decompiler_](https://hex-rays.com/decompiler)
- Pour Binja : [_Binary Ninja Decompiler_](https://docs.binary.ninja/getting-started.html)

Pour les comparer, vous pouvez notamment utiliser [_dogbolt_](https://dogbolt.org/) ([code source](https://github.com/decompiler-explorer/decompiler-explorer)) :
![](images/pasted-image-20261207211003.png)
<!-- REVIEW: "leur documentations" -> "leurs". Liens Markdown cassés : "Binja:[ _Binary" et "utiliser[ _dogbolt_]" (espace mal placé, le lien s'affiche avec un espace souligné). Le lien dogbolt pointait sur le repo GitHub, alors que la capture montre le site dogbolt.org. -->

### Ça décompile !

Nous avons de la chance : dans les strings de l'exécutable, nous trouvons la chaîne de caractères correspondant à la DLL trouvée plus tôt, déclarée ici :

![](images/pasted-image-20261115113900.png)

On peut alors regarder les références (xrefs) à cette chaîne de caractères :

![](images/pasted-image-20261115113932.png)

On voit ici que la bibliothèque est chargée avec `LoadLibraryW`, puis que l'adresse des fonctions suivantes est récupérée avec l'API Windows `GetProcAddress`, qui renvoie l'adresse d'une fonction exportée par la DLL à partir de son nom.
![](images/pasted-image-20261207213829.png)
<!-- REVIEW: "GetProcAdress" -> "GetProcAddress" ; "la librairie est utilisé pour appeler les fonction suivante" -> "utilisée", "fonctions suivantes". "retourne la fonction se trouvant à l'endroit spécifié" était imprécis : on donne un NOM, on récupère une ADRESSE. LoadLibraryW est visible sur la capture mais n'était pas mentionné. -->

La réponse est la première fonction utilisée (`CreateCheckLicense`, qui est ensuite appelée).
### Réponse
```
CreateCheckLicense
```

## 10
```
The malware implements a computationally intensive loop to stall execution. Which MITRE ATT&CK technique ID describes this behavior?
```

On trouve directement dans la fonction `CreateCheckLicense` cette partie de code, totalement inutile:

![](images/for.png)

En faisant un peu de recherche :
![](images/pasted-image-20261207213929.png)

### Réponse
```
T1678
```
## 11

```
Which file is used as the encrypted container for the Stage-3 payload?
```

Nous allons rentrer dans la DLL, car le reste du code de l'exécutable ne semble plus très intéressant.
En utilisant Binary Ninja, dans les strings on peut voir la chaîne de caractères :
![](images/pasted-image-20261207214647.png)

Celle-ci est utilisée ici, comme paramètre d'une fonction que j'ai renommée `hash_resolver` (expliquée à la question suivante) :
![](images/pasted-image-20261207214927.png)
<!-- REVIEW (compréhension) : "hash_resolver" apparaît sur la capture sans explication, c'est expliqué seulement en Q12. Un renvoi évite de perdre le lecteur. -->

Le retour de cette fonction (un pointeur de fonction) est stocké dans `data_10021918`, puis appelé quelques lignes plus bas :
![](images/pasted-image-20261207215030.png)
Cette fonction est `NtCreateFile` (résolue via le hash `0x972fbca7`), appelée ici pour **ouvrir** le fichier `phc.xml` et le lire. Passer par l'API native (`ntdll`) plutôt que par `CreateFileW` permet d'éviter certains hooks posés par les EDR sur `kernel32`. Ouvrir et charger un fichier `.xml` de cette façon est suspect : on en déduit que c'est probablement le 3ᵉ stage.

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
- elle parcourt le PEB (`Ldr->InMemoryOrderModuleList`) pour énumérer les DLL chargées 
- elle hache le nom de chaque DLL (ROL 6, addition et majuscules) et le compare au premier hash
- elle parcourt la table d'exports de la DLL trouvée et compare le hash de chaque nom au second hash
- elle renvoie l'adresse de la fonction correspondante

Elle est également beaucoup appelée, comme le montrent les références :
![](images/pasted-image-20261117212815.png)

En réimplémentant l'algorithme, on retrouve les API résolues dans le code décompilé, par exemple :

| Hash DLL | Hash fonction | API |
|---|---|---|
| `0x4d0ba79f` | `0x972fbca7` | `ntdll.dll!NtCreateFile` |
| `0x578b6d49` | `0x54346190` | `kernel32.dll!Sleep` |


Maintenant que l'on a compris comment fonctionne le résolveur, on peut mieux comprendre le code :

```c
// toutes les API sont résolues par hash via hash_resolver (0x1000133c)

status = NtCreateFile(&hFile, FILE_GENERIC_READ, "plugins\\phc.xml", FILE_OPEN);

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
<!-- REVIEW: la string est "\plugins\phc.xml" (cf. capture Q11), pas "phc.xml". Point intéressant à souligner dans le texte : phc.xml est exécuté DEPUIS SON PREMIER OCTET (phc_buffer est passé comme callback). Ça explique les 12 octets avant le "MZ" en Q13/14. -->

### Réponse
```
0x1000133c
```
## 13 et 14
```
Which bitwise operation is used to decrypt the Stage-3 payload?
What is the decryption key used for the Stage-3 payload? (hex)
```

On pourrait essayer de lire le code, mais vu la taille des fonctions, n'y aurait-il pas une meilleure façon de faire ?
<!-- REVIEW: "il n'y aurait-il pas" -> "n'y aurait-il pas" (double négation). -->

En regardant `phc.xml`, on voit énormément d'octets `0xb5`. Puisque nous cherchons du code dans ce fichier, il est fort probable que ce soit une DLL ou un exécutable, et donc qu'il contienne beaucoup d'octets à `0x00` (padding, en-têtes...).
<!-- REVIEW: "il y est potentiellement beaucoup d'octet" -> "il y ait ... d'octets". -->

![](images/pasted-image-20261117220300.png)

Or, avec un XOR à clé d'un octet, `0x00 XOR K = K` : les zones de zéros du fichier d'origine apparaissent comme des suites de `K` dans le fichier chiffré. L'octet le plus fréquent (`0xb5`) est donc un bon candidat pour la clé, et comme `K XOR K = 0x00`, il suffit de XORer tout le fichier par `0xb5` pour vérifier.
<!-- REVIEW (raisonnement) : "N XOR N donne forcément 0x00" est vrai mais c'est l'autre sens qui explique POURQUOI on voit des 0xb5 (0x00 ^ K = K). "tous le fichier" -> "tout le fichier". -->

```bash
❯ xxd -p -c 1 Plugx/IFIR-7R-I2R8/plugins/phc.xml | awk '{ printf "%02x", xor(strtonum("0x"$1), 0xb5) }' | xxd -r -p > Plugx/IFIR-7R-I2R8/plugins/phc.xml.xor
```

On peut voir que le *magic number* (la signature de début de fichier) d'un PE (*Portable Executable*), `MZ`, se trouve un peu plus loin dans le fichier :
![](images/pasted-image-20261117220403.png)

Les 12 premiers octets (`0xc` en hexadécimal) sont un petit stub de shellcode : comme vu à la question 12, le loader exécute `phc.xml` depuis son premier octet, et ce stub sert à lancer la DLL qui suit (chargement réflectif, en mémoire). Pour analyser la DLL seule, on peut les retirer :

```bash
tail -c +$((0xc + 1)) Plugx/IFIR-7R-I2R8/plugins/phc.xml.xor > Plugx/IFIR-7R-I2R8/plugins/phc.xml.xor.dll
```

Nous avons bien un fichier `PE32`, plus précisément une DLL 32 bits :

![](images/pasted-image-20261117220443.png)

### Réponse
Opération utilisée :
```
XOR
```
Clé utilisée :
```
0xB5
```
## 15
```
Which Windows API is used by the malware to dynamically resolve additional API functions?
```
En observant une des fonctions appelées dans le `DllMain`, on tombe sur ce genre de code :

![](images/pasted-image-20261208181633.png)

On peut voir que le code construit des chaînes de caractères qui, une fois désobfusquées, sont des noms d'API (ici en commentaire). Chaque caractère (sauf le premier) est XORé avec une clé qui dépend de sa position : `((i - 90) ^ 0xA6)`. On peut les déchiffrer avec le code suivant :

```python
def decode(raw: bytes, add: int, xor_key: int) -> str:
    buf = bytearray(raw)
    for i in range(1, len(buf)):
        buf[i] ^= ((i + add) & 0xff) ^ xor_key
    return buf.decode("latin-1")

print(decode(b"Cma|iEkeles", -90, 0xA6))  # CloseHandle
```

Ces noms de fonctions sont tous passés en paramètre de la même fonction, que j'ai renommée `load_api` :
![](images/pasted-image-20261208181830.png)

On peut voir ici que cette fonction parcourt les modules chargés et appelle `GetProcAddress` sur chacun jusqu'à trouver la fonction demandée.
Cette fonction « récupère l'adresse d'une fonction exportée » ([documentation Windows](https://learn.microsoft.com/en-us/windows/win32/api/libloaderapi/nf-libloaderapi-getprocaddress)) dans une bibliothèque spécifiée, et permet donc de résoudre dynamiquement les fonctions des bibliothèques.

### Réponse
```
GetProcAddress
```
## 16
```
The malware ensures persistence by modifying the Windows Registry. Identify the full registry key path and the specific value name created.
```

Dans ce 3ᵉ stage du malware, nous avons vu que toutes les chaînes de caractères sont obfusquées, et plus ou moins simples à déchiffrer.
C'est pourquoi l'analyse statique n'est souvent pas la plus efficace pour ce genre d'investigation. Il faut alors utiliser des outils d'analyse dynamique tels que _x32dbg_.

### Parenthèse sur l'analyse dynamique

#### Pourquoi ne pas le faire statiquement ?
Techniquement, il serait possible dans certains cas de se contenter d'analyser le code désassemblé (statique), mais l'analyse dynamique est souvent plus rapide.
Le but de l'analyse dynamique est de lancer le code que l'on analyse et de poser des _breakpoints_ (points d'arrêt) pour voir les valeurs utilisées (dans notre cas, surtout les chaînes une fois désobfusquées).

#### ATTENTION
Lancer le malware sur votre machine la compromet totalement !
Il existe des techniques pour analyser en se protégeant, voici quelques conseils :
- Utiliser une machine virtuelle
- Démarrer cette VM avec un hyperviseur **à jour** (QEMU, VMware, VirtualBox...)
	- S'il ne l'est pas, des vulnérabilités peuvent être exploitées pour s'échapper de la VM et contaminer le système hôte
	- Utiliser un OS hôte différent de celui de la VM (par exemple un hôte Linux pour une VM Windows) limite aussi l'impact d'un malware qui s'échapperait
- Ne pas connecter la machine à Internet
	- Il est tout de même possible d'analyser les requêtes envoyées en simulant un réseau avec des outils comme [FakeNet](https://github.com/mandiant/flare-fakenet-ng)

Tout cela n'est pas sans contrepartie : les développeurs derrière ces malwares utilisent des méthodes dites d'anti-VM et analysent votre machine pour détecter si elle est virtuelle.
Pour vérifier et améliorer la discrétion de votre VM, vous pouvez utiliser des outils comme :
- Détecteurs de VM (pour tester votre VM) :
	- [Pafish](https://github.com/a0rtega/pafish) : donne rapidement une conclusion sur la détection d'une VM
	- [al-khaser](https://github.com/ayoubfaouzi/al-khaser) : toujours maintenu et plus poussé
- Modification du binaire de votre hyperviseur :
	- [VMHide par Eric Parker](https://github.com/atericparker/VMHide) pour QEMU
	- ...
- Utiliser une machine faite pour ça !

Dans mon cas, j'utilise un QEMU à jour, modifié avec VMHide.
Si j'analyse un malware récent, j'utilise une VM dans un réseau isolé prévu pour cela, ou une machine physique totalement isolée.

### Reprenons

On utilise ici l'outil [x64dbg](https://x64dbg.com/), qui existe pour les architectures 32 bits (x32dbg) et 64 bits (x64dbg).
C'est un débogueur assez simple à prendre en main, nous allons le détailler petit à petit.

La DLL que nous analysons (déchiffrée depuis `phc.xml`) n'est jamais écrite sur le disque : elle est chargée directement en mémoire par le shellcode, à une adresse qu'on ne connaît pas à l'avance. Il faut donc d'abord la retrouver en mémoire.
Dans IDA, on voit que son `DllMain` appelle `DisableThreadLibraryCalls` tout au début :
![](images/pasted-image-20261208190727.png)

On peut alors, sur x32dbg (car c'est une DLL 32 bits), mettre un point d'arrêt sur `kernel32.DisableThreadLibraryCalls`.

![](images/pasted-image-20261208193009.png)

En regardant la pile d'appels (ci-dessus), on tombe rapidement sur une adresse qui n'appartient à aucun module (pas de fichier sur disque derrière) ; en cliquant dessus, on arrive dans le code désassemblé de la DLL du stage 3, déjà déchiffrée en mémoire.

![](images/pasted-image-20261208192949.png)

En remontant tout en haut de la région mémoire, on obtient l'adresse de base de notre bibliothèque (`0x033D0000`).
![](images/pasted-image-20261208193100.png)
Cela sert à une chose : dans Binary Ninja ou IDA, nous pouvons _rebase_ le binaire, c'est-à-dire modifier son adresse de base pour qu'elle corresponde à celle en mémoire.

![](images/pasted-image-20261208193212.png)

On peut voir que l'appel à la fonction `DisableThreadLibraryCalls` se trouve au même endroit dans x32dbg et Binary Ninja :
- x32dbg :
![](images/pasted-image-20261208193415.png)
- Binja :
![](images/pasted-image-20261208193519.png)

On a les mêmes instructions aux mêmes adresses entre Binary Ninja et x32dbg, ce qui nous permettra de mettre des points d'arrêt aux endroits critiques.
Pour cette question, aucune API du Registre Windows (`RegOpenKeyExW`, `RegSetValueExW`...) n'apparaît en clair : il faut donc rechercher dans les longues chaînes de caractères chiffrées et voir comment elles sont utilisées.
Comme ici :
![](images/pasted-image-20261208195445.png)

Elle est ensuite utilisée dans une fonction qui prend en premier paramètre `0x80000001`, qui est la valeur de la constante `HKEY_CURRENT_USER` : c'est un bon indice que cette fonction manipule le Registre.

![](images/pasted-image-20261208195523.png)

En mettant un breakpoint à cette adresse (commande x32dbg) :
```
bp 033f2058
```

On trouve rapidement les chaînes de caractères qui nous intéressent :

![](images/pasted-image-20261208195708.png)

Le malware ouvre la clé du Registre qui permet de lancer des applications à chaque ouverture de session, `HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Run`, et y ajoute la valeur `Foxit Updater` pointant vers `C:\Users\Public\Foxit PDF Editor\FoxitUpdater.exe`, comme moyen de persistance.

### Réponse

```text
HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run, Foxit Updater
```

## 17
```text
Which Windows API does the malware use to establish a connection to the C2 server?
```

En déchiffrant les différentes chaînes de caractères, on retrouve petit à petit toutes les API utilisées :
![](images/pasted-image-20261207114030.png)

Et notamment :
![](images/pasted-image-20261207124855.png)
`WinHttpConnect` indique le serveur cible (nom de domaine) et le port de la session HTTP ; la requête elle-même est ensuite envoyée avec `WinHttpOpenRequest` / `WinHttpSendRequest`.

### Réponse
```
WinHttpConnect
```
## 18
```
What is the C2 server used by the malware?
```

L'argument de `WinHttpConnect` (le nom du serveur) n'est pas présent en clair dans le binaire : il est reconstruit à l'exécution. On peut donc le retrouver avec l'analyse dynamique.

On met alors un _breakpoint_ juste avant l'appel de cette fonction et on continue l'exécution :


![alt text](images/domain.png)

On a alors le nom de domaine à l'adresse `[edi+4]`, chargée dans `eax` par l'instruction `lea eax, [edi+4]` :

### Réponse
```
autodealersflorida.com
```
