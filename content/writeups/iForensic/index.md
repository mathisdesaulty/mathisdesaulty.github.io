---
title: "Forensic iOS 3/3 — FCSC : iForensic"
date: 2026-12-18
draft: false
tags: ["FCSC", "forensic", "iOS", "iLEAPP", "hackropole"]
categories: ["Hard"]
summary: "Write-up de la série iForensic du FCSC : analyse d’une sauvegarde iTunes et d’un sysdiagnose d’iPhone compromis."
---

Ce post est la suite des précédents, ["Forensic iOS 1/3 : Backup"](/posts/forensic-ios-backup/) et ["Forensic iOS 2/3 : Sysdiagnose"](/posts/forensic-ios-sysdiagnose/), que je vous conseille d'aller lire avant celui-ci.
Dans ces premiers posts, nous avons analysé le backup et le sysdiagnose d'un iPhone. Nous allons maintenant mettre en pratique ce que nous avons vu !


## iCrash

___
> Il semblerait qu’un flag se soit caché à l’endroit où sont stockés les crashes sur le téléphone …
___

Celui-là, je peux vous assurer que vous pouvez le trouver tout seuls :)

## iDevice
___

> Pour commencer, trouvez quelques informations d’intérêt sur le téléphone : version d’iOS et identifiant du modèle de téléphone.

___

Pour le moment, on va s'aider le moins possible d'iLEAPP.

Il faut savoir que, dans le backup, le fichier `Info.plist` est un fichier XML lisible : il est donc possible d'en extraire des informations :
```bash
❯ file backup/Info.plist
backup/Info.plist: XML 1.0 document, ASCII text
❯ grep -r -a --ignore-case "product" -n backup/Info.plist -A 3
1520:   <key>Product Type</key>
1521-   <string>iPhone12,3</string>
1522:   <key>Product Version</key>
1523-   <string>16.0</string>
1524-   <key>Serial Number</key>
1525-   <string>C39ZL6V1N6Y6</string>
❯ grep -r -a --ignore-case "build" -n backup/Info.plist -A 3
1501:   <key>Build Version</key>
1502-   <string>20A362</string>
1503-   <key>Device Name</key>
1504-   <string>Robert’s iPhone</string>
```
On a donc le flag : `FCSC{iPhone12,3|20A362}`
## iWiFi
___

> Pour continuer, trouvez quelques informations d’intérêt sur le téléphone : SSID et BSSID du réseau WiFi sur lequel le téléphone est connecté ainsi que le compte iCloud associé au téléphone.

___
Nous pouvons maintenant commencer à utiliser iLEAPP.
On utilise ici le type `itunes` :
```bash
python3 /home/mathis/Documents/tools/iLEAPP/ileapp.py -t itunes -i /home/mathis/Documents/ctf/hackropole/icrash/backup -o /tmp/ileapp_output
```
### Partie WiFi
Parmi les réseaux WiFi auxquels le téléphone a accédé, nous avons :
![](images/pasted-image-20260922154855.png)

On a alors les deux premières parties du flag, composées du SSID et du BSSID du seul réseau WiFi connu : `FCSC{FCSC|66:20:95:6c:9b:37`.
### Partie iCloud
Je suis parti du principe que nous pouvions trouver cette information à plusieurs endroits. Le premier que j'ai trouvé, c'est le compte utilisé pour installer les applications :
![](images/pasted-image-20260922155321.png)
Nous pouvons donc tester le flag complet : `FCSC{FCSC|66:20:95:6c:9b:37|robertswigert@icloud.com}`
## iTreasure
___
> Avant la remise du téléphone à la douane, le propriétaire du téléphone a eu le temps d’envoyer un trésor. Retrouvez ce trésor.

___
En utilisant iLEAPP, nous avons les messages en clair dans « SMS & iMessages » :
![](images/pasted-image-20260922160651.png)
Et en descendant :
![](images/pasted-image-20260922160709.png)
Il y a une petite erreur ici (sûrement parce qu'il s'agit d'un fichier HEIC), mais il est possible de retrouver l'image dans le dossier `_HTML` :
![](images/pasted-image-20260922160932.png)
## iNvisible
___
> Il semblerait qu’un message n’ait pas pu s’envoyer … Retrouvez le destinataire de ce message.

___
Étrangement, il n'est pas possible, dans iLEAPP, de trouver les messages qui n'ont pas réussi à s'envoyer. On peut alors utiliser, comme vu précédemment, `elegantbouncer` pour accéder à la base de données des messages :

```bash
elegantbouncer --ios-extract backup --output /tmp/reconstructed
find /tmp/reconstructed | grep sms.db
```

Ce qui nous donne ce fichier :
```text
/tmp/reconstructed/HomeDomain/Library/SMS/sms.db
```

On peut alors l'ouvrir avec votre outil de base de données SQL favori, personnellement `sqlitebrowser` :
![](images/pasted-image-20260922195805.png)

On peut voir dans les chats qu'une conversation a eu lieu avec `kristy.friedman@outlook.com`, mais qu'elle n'a pas de date de dernière lecture, sûrement parce que rien n'a été envoyé.

Le flag est donc : `FCSC{kristy.friedman@outlook.com}`
## iBackdoor 1/2
___

>Vous continuez vos analyses afin de trouver la _backdoor_ sur le téléphone. Vous finissez par vous rendre compte qu’une application est compromise et que le téléphone était infecté au moment de la collecte … Trouvez l’identifiant de l’application compromise ainsi que l’identifiant de processus (_PID_) du _malware_.

___
Pour détecter une backdoor, je pense d'abord aux processus qui étaient en cours d'exécution sur le téléphone. Par chance, nous avons accès à un sysdiagnose, qui contient le fichier `ps.txt`, qui peut notamment être parsé à l'aide d'iLEAPP.

En se baladant dans l'arbre des processus, on peut trouver du base64 dans les paramètres. C'est étrange venant de l'application Signal, sachant que nous avions vu au préalable que celle-ci était désinstallée :
![](images/pasted-image-20260922201114.png)

On peut alors décoder cette chaîne en base64 :

![](images/pasted-image-20260922201242.png)

![](images/pasted-image-20260922201304.png)

Cela crée une connexion vers un port quelconque à l'adresse IP `98.66.154.235`, ce qui ressemble fortement à une backdoor.

Avec les informations de la ligne, on peut construire le flag : `FCSC{org.whispersystems.signal|344}`.
## iBackdoor 2/2
___
> Maintenant que vous savez quelle application a été compromise, retrouvez comment est-ce que l’attaquant a récupéré l’application légitime, préalablement à l’infection.
>
> Il vous faudra retrouver :
>
> - L’identifiant de l’application utilisée pour récupérer l’application légitime;
> - Le chemin utilisé pour stocker l’application légitime;
> - La date de désinstallation de l’application légitime (en heure locale).
___

Premièrement, dans les applications désinstallées, j'ai trouvé plusieurs fois l'application `TrollDecrypt`, qui permet de déchiffrer des applications iOS, notamment pour les exploiter. Celle-ci est obligatoirement installée depuis l'application `TrollStore` :

![](images/pasted-image-20260922213117.png)

On peut alors partir du principe que c'est cette application qui a servi à exploiter Signal. Son identifiant est `com.fiore.trolldecrypt`.

Il faut maintenant trouver un fichier qui contient cette version déchiffrée de Signal.
Par chance, nous avons dans ce sysdiagnose des fichiers `FilesystemMeta` qui donnent (comme décrit [dans la partie 2](/posts/forensic-ios-sysdiagnose/)) la liste des fichiers présents sur le disque du téléphone.
On peut alors faire une petite recherche dans le fichier `private_var-dev_disk1s2.fslisting`, qui liste les fichiers de la partition `/private/var` du téléphone :
```bash
cat private_var-dev_disk1s2.fslisting | grep Signal | grep Troll
```
```text
66605056        66603101        -       0       1744033541      33188   501     501     /private/var/mobile/Library/TrollDecrypt/decrypted/Signal_7.53_decrypted.ipa
```

On trouve directement le `.ipa` (pour _iOS App Store Package_), et la date de désinstallation se trouve dans la partie « applications désinstallées » d'iLEAPP :

![](images/pasted-image-20260922213143.png)
## iC2
___
> Retrouvez le nom de l’outil malveillant déployé sur le téléphone, ainsi que le protocole, l’adresse IP et le port de communication vers le serveur C2.
___
Pour comprendre un peu mieux, nous devons faire des recherches sur ce que nous avons trouvé plus tôt.
Premièrement, dans les processus :
![](images/pasted-image-20260922202413.png)

Nous voyons, lié à Signal, [Mussel](https://github.com/UrbanCompass/Mussel), un exécutable notamment utilisé par SeaShell pour faire de la post-exploitation sur iOS et macOS.
SeaShell est souvent installé via **TrollStore**, comme **TrollDecrypt**.
Il est donc fort probable qu'il ait été utilisé sur ce téléphone et qu'il ait permis de créer cette backdoor avec *Mussel*.
Nous connaissons déjà le protocole, l'adresse IP et le port : `tcp://98.66.154.235:29552`. Nous avons donc le flag : `FCSC{SeaShell|TCP|98.66.154.235|29552}`.
## iCompromise

> Afin de conclure votre analyse, retrouvez le vecteur d'infection initial.
> Il vous faudra identifier :
> - la vulnérabilité utilisée (numéro de CVE) ;
> - la date d'infection initiale (en heure UTC, sans les secondes).

On sait que TrollStore a été installé sur l'appareil (TrollDecrypt, utilisé pour déchiffrer Signal, en dépend).
En cherchant les vulnérabilités exploitées pour installer TrollStore, on trouve rapidement [TrollRestore](https://github.com/JJTech0130/TrollRestore), qui exploite la **CVE-2024-44252**.
Cette vulnérabilité exploite le service de gestion des sauvegardes d'Apple (MobileBackup) pour modifier des fichiers système protégés : une sauvegarde forgée remplace le binaire d'une app système par TrollHelper, qui installe ensuite TrollStore.

Nous commençons par exporter les logs à l'aide de la commande suivante :

```bash
❯ unifiedlog_iterator --mode log-archive -i ./sysdiagnose_2025.04.07_08-06-18-0700_iPhone-OS_iPhone_20A362/system_logs.logarchive -o output.csv -f csv
```

Dans ces logs, on repère des activités suspectes autour de `com.apple.mobilebackup2` :

```csv
462009:2025-04-07T13:39:20.370Z,...,user/501/com.apple.mobilebackup2 [1036],...,xpcproxy spawned with pid 1036,,3DB33DA9FEE547569C582B762DCF13C7,Pacific
466045:2025-04-07T13:39:20.392Z,...,user/501/com.apple.mobilebackup2 [1036],...,Successfully spawned BackupAgent2[1036] because ipc (mach),,3DB33DA9FEE547569C582B762DCF13C7,Pacific
470653:2025-04-07T13:39:21.879Z,...,user/501/com.apple.mobilebackup2 [1036],...,exited due to exit(0),,3DB33DA9FEE547569C582B762DCF13C7,Pacific
510325:2025-04-07T13:40:25.753Z,...,user/501/com.apple.mobilebackup2,...,service state: spawn scheduled,,3DB33DA9FEE547569C582B762DCF13C7,Pacific
510342:2025-04-07T13:40:25.766Z,...,user/501/com.apple.mobilebackup2 [1044],...,Successfully spawned BackupAgent2[1044] because ipc (mach),,3DB33DA9FEE547569C582B762DCF13C7,Pacific
513789:2025-04-07T13:40:27.135Z,...,user/501/com.apple.mobilebackup2 [1044],...,exited due to exit(0),,3DB33DA9FEE547569C582B762DCF13C7,Pacific
805529:2025-04-07T13:40:54.077Z,...,remoted,...,Registered remoted service: com.apple.mobilebackup2.shim.remote,...,9B490BD953AF4EFFA953CBB28A590182,Pacific
```

On constate une utilisation anormale de `com.apple.mobilebackup2` : le service de sauvegarde/restauration est déclenché depuis un ordinateur branché en USB (`shim.remote`).

Pourquoi c'est suspect :
- **BackupAgent2 ne tourne qu'environ 1,4 s**, alors qu'une vraie sauvegarde prend des minutes. Ça correspond à une mini-sauvegarde forgée.
- **Le téléphone redémarre juste après** : le Boot UUID passe de `3DB33DA9…` à `9B490BD9…`. Une restauration se termine par un reboot, une sauvegarde non.
- **TrollStore et TrollDecrypt sont utilisés dans les minutes qui suivent** (13:45), ce que l'on peut vérifier dans iLEAPP.

```text
FCSC{CVE-2024-44252|2025-04-07 13:40}
```