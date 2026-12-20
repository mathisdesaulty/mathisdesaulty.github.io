---
title: "Forensic iOS 1/3 : Backup"
date: 2026-09-21
draft: false
tags: ["forensic", "ios", "mobile"]
platform: "iOS"
toc: true
description: "Analyse Forensic sur iOS 1/3. Des fichiers illisibles d'un backup iPhone à leur reconstruction avec Manifest.db, iLEAPP et ELEGANT BOUNCER."
---

Nous pouvons avoir plusieurs artefacts pour de l'analyse d'un mobile sous iOS. Ici nous allons couvrir ce qui est des backups de l'iphone et du sysdiagnose. 

Ce post se fera en 3 parties: 
- Aujourd'hui, l'analyse d'un backup
- L'analyse d'un Sysdiagnose
- La mise en pratique avec le challenge `iForensics` dispo [sur le site de l'Hackropole](https://hackropole.fr/fr/challenges/forensics/fcsc2025-forensics-iforensics-1/)

## Backup iOS (iTunes/Finder)

Nous n'allons pas parler ici de comment faire un backup d'un iOS. Ce sujet est assez bien documenté, voici quelques ressources qui pourrons vous plaire : 
* [Back up iPhone - Apple](https://support.apple.com/fr-fr/guide/iphone/iph3ecf67d29/ios)
* [Forensics des sauvegardes iOS (triage centré sur la messagerie) - HackTricks](https://hacktricks.wiki/fr/generic-methodologies-and-resources/basic-forensic-methodology/ios-backup-forensics.html#triage-pilot%C3%A9-par-les-ioc-avec-mvt)

___

**ATTENTION**
Les backups peuvent être chiffrés ou non. Si vous avez un backup chiffré, c'est qu'il contient des informations confidentielles :

* Les mots de passe enregistrés (dont les mots de passe Wi-Fi, via le Keychain)
* Les données Santé (HealthKit) et HomeKit
* L'historique quasiment complet (temps de rétention) des sites web consultés (Safari)
* L'historique d'appels
* ...

Pour ce qui est des backups non chiffrés, elles contiennent moins d'informations, les plus importantes sont :

* Les données des apps (photos, messages, documents, bases SQLite...)
* Les métadonnées du système (réseaux Wi-Fi connus/scannés, appairages Bluetooth, positions GPS mises en cache...)
**Dans les deux cas, ces backups ne sont pas des copies parfaites du système à l'instant T.**
Pour plus d'informations sur les différences entres ces deux types, vous avez la [documentation d'Apple](https://support.apple.com/en-us/108353). 

Nous allons ici traiter un **backup non chiffré**, pour montrer qu'il est tout de même possible d'en tirer des informations. Les deux sont analysées de la même façon donc ce que je vais vous présenter fonctionne sur toutes ! 

Tout de même, pour la partie déchiffrement de ce backup, je vous conseille le site [Hacktricks](https://hacktricks.wiki/en/generic-methodologies-and-resources/basic-forensic-methodology/ios-backup-forensics.html#acquiring--decrypting-the-backup-usb--finder--libimobiledevice).
___

## La forme d'un backup

Le backup utilisé ici est celui du challenge `iForensics` dispo [sur le site de l'Hackropole](https://hackropole.fr/fr/challenges/forensics/fcsc2025-forensics-iforensics-1/).

Pour ma part, il est compressé : `backup.tar.xz`

Si on le décompresse il se compose de cette façon: 

```bash
❯ tree backup | head
backup
├── 00
│   ├── 004250c6f2815c99912685c230f204b3fa7e2ff2
│   ├── 005cc965864ad5e6a4da3b1296509c0fbf7e5f37
│   └── 00c83ecd913aebb7396e2b456ecdcad4774f755f
├── 01
│   ├── 0113f67ef148a0da9cfce40fddf335320452691f
│   ├── 011c6d4209c1e744c08b0e6730cb4902d78e373d
│   ├── 012707a2ae34d77a28b16a9e443b780ea4e6b0aa
│   ├── 017eed5ca0dfc7058d0021721ef90c56bf8ad25b
......
|
├── Info.plist  
├── Info.xml  
├── Manifest.db  
├── Manifest.db-shm  
├── Manifest.db-wal  
├── Manifest.plist  
└── Status.plist
```

Plusieurs dossier avec deux octets en hexa, qui correspondent au 2 premier octets du nom des fichiers contenu dedans, voici un exemple avec le nom et le type de fichier :

```bash
❯ file backup/a1/*
backup/a1/a155ac75fb260fafc9d610ccf64b684c75d56878: XML 1.0 document, ASCII text
backup/a1/a1715357ee24a6b1cb52f6e177dee5ced151c540: CoreAudio Format audio file version 1
backup/a1/a19c4e4c734846ef21afa0a48fbe0314415c14d2: CoreAudio Format audio file version 1
backup/a1/a1d12f563619539c9420b400d31bfe1916f2dd2d: CoreAudio Format audio file version 1
backup/a1/a1f9df410ad0904533f2b4971985b0d1880c4b2b: PDP-11 UNIX/RT ldp
```

Comme ça, ces noms n'ont aucun sens, mais ils en ont beaucoup plus si l'on regarde le fichier `Manifest.db`, qui permet de mapper (faire correspondre) l'arborescence d'iOS.

On peut utiliser `sqlitebrowser` pour ouvrir la base de données `Manifest.db`:

![](images/pasted-image-20260913144021.png)

![](images/pasted-image-20260913143941.png)

En parcourant la table "Files" on a alors l'ID de chaque fichier, qui correspond au nom des fichiers qui se trouve dans backup et on peut voir que sur l'avant-dernière collone, le flag 1 signifie que c'est bien un fichier qui peut être lu:

```bash
❯ file backup/00/*
backup/00/004250c6f2815c99912685c230f204b3fa7e2ff2: CoreAudio Format audio file version 1
backup/00/005cc965864ad5e6a4da3b1296509c0fbf7e5f37: Apple binary property list
backup/00/00c83ecd913aebb7396e2b456ecdcad4774f755f: Apple binary property list
```

Techniquement ça marche pas trop mal, est ce qu'il y aurait pas une manière d'analyser plus simplement ?

## iLEAPP 

C'est un outil que l'on ne va pas voir qu'une seule fois, il est conseillé pour débuter en forensic sur iOS pour sa simplicité d'utilisation, mais nous verrons qu'il possède des limitations.

Techniquement, il parse l'entièreté de la backup pour y trouver des artefacts connus et les mets en forme pour les lire plus confortablement.

### Comment l'utiliser

Voici la commande qui permet de l'utiliser sur le backup décompressé : 

```bash
❯ python3 ileapp.py -t itunes -i ./backup_folder -o /tmp/ileapp_output
```

Voici une partie de ce que l'on retrouve comme informations :
![](images/pasted-image-20260913211344.png)

C'est quand même plus beau que le `Manifest.db` !

#### Analyse des artefacts

Il y a beaucoup trop de chose à observer ici, voici quelques points notables: 

Vous pouvez trouver l'ensemble des messages **ENREGISTRÉS** avec les conversations:
![](images/pasted-image-20260913211452.png)

Il est également possible par exemple de géolocaliser le téléphone avec des SSID connus: 
![](images/pasted-image-20260915201155.png)
En effet, les SSID sont souvent uniques et sont la plupart du temps recensés sur des sites comme [WiGLE](https://wigle.net/). 

Bien entendu, les possibilités sont infinies et nous parlerons de cas précis dans le Write-Up de iForensics disponible bientôt.
iLEAPP est un projet communautaire dans lequel vous pouvez créer vos propres scripts pour parser des artefacts. Il ne tient qu'à vous de l'améliorer !

### Se balader dans l'arborescence

Si vous ne trouvez pas un fichier précis, il se peut qu'iLEAPP l'ait bien extrait sans l'afficher dans son rapport. Jetez alors un œil au dossier `data`.

```bash
❯ tree /tmp/ileapp_output/iLEAPP_Output_2026-09-15_Tuesday_191831/data -d
/tmp/ileapp_output/iLEAPP_Output_2026-09-15_Tuesday_191831/data
└── private
    └── var
        ├── containers
        │   └── Shared
        │       └── SystemGroup
        │           └── systemgroup.com.apple.bluetooth
        │               └── Library
        │                   ├── Database
        │                   └── Preferences
        ├── mobile
        │   ├── Containers
        │   │   ├── Data
        │   │   │   ├── Application
        │   │   │   │   ├── com.apple.AppStore
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   ├── com.apple.ios.StoreKitUIService
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   ├── com.apple.mobilemail
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   ├── com.apple.mobilesafari
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   ├── com.apple.MobileSMS
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   ├── com.apple.PosterBoard
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   ├── com.burbn.instagram
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   └── io.olvid.messenger
        │   │   │   │       └── Library
        │   │   │   │           └── Preferences
        │   │   │   └── PluginKitPlugin
        │   │   │       ├── com.apple.AppleMediaDiscovery.AMDEngagementExtension
        │   │   │       │   └── Documents
        │   │   │       └── com.apple.weather.poster
        │   │   │           └── Documents
        │   │   └── Shared
        │   │       └── AppGroup
        │   │           ├── 243LU875E5.groups.com.apple.podcasts


...
```

Il faut savoir que ces fichiers sont triés avec iLEAPP et donc ce n'est pas à 100% fiable à ce que l'on pourrait avoir sur l'arborescence de l'iPhone. 
Dans la plupart des cas, les informations importantes se trouveront ici et vous n'aurez pas besoin de chercher plus loin. 

## Si on veut aller plus loin ? Elegant Bouncer

Cela est utile dans des cas précis:
* iLEAPP n'est pas mis à jour assez vite
* Aller plus loin dans votre démarche
* La curiosité !

Il existe une autre solution: [**ELEGANT BOUNCER**](https://github.com/msuiche/elegant-bouncer).

Il permet de refaire l'entièreté de l'arborescence iOS, avec les données que vous possédez dans le backup à l'aide de `Manifest.db`, et s'utilise de cette façon:

```bash
elegantbouncer --ios-extract backup --output /tmp/reconstructed
```

Et oui, c'est bien moins lisible qu'iLEAPP, mais l'architecture des dossiers suit celle d'iOS et vous pouvez alors vous référez à tous les travaux disponible sur la documentation de l'iPhone et en ligne.
