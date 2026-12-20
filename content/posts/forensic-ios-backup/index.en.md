---
title: "Forensic iOS 1/3: Backup"
date: 2026-09-21
draft: false
tags: ["forensic", "ios", "mobile"]
platform: "iOS"
toc: true
description: "iOS forensics 1/3. From the unreadable files of an iPhone backup to their reconstruction with Manifest.db, iLEAPP and ELEGANT BOUNCER."
---

There are several artifacts you can use when analysing a mobile device running iOS. Here we will cover iPhone backups and sysdiagnoses.

This series comes in 3 parts:
- Today, analysing a backup
- Analysing a Sysdiagnose
- Putting it into practice with the `iForensics` challenge, available [on the Hackropole website](https://hackropole.fr/fr/challenges/forensics/fcsc2025-forensics-iforensics-1/)

## iOS backup (iTunes/Finder)

We won't talk about how to back up an iOS device here. The topic is well documented, and here are a few resources you may like:
* [Back up iPhone - Apple](https://support.apple.com/en-us/guide/iphone/iph3ecf67d29/ios)
* [iOS Backup Forensics (messaging-centric triage) - HackTricks](https://hacktricks.wiki/en/generic-methodologies-and-resources/basic-forensic-methodology/ios-backup-forensics.html)

___

**WARNING**
Backups can be encrypted or not. If you have an encrypted backup, it contains confidential information:

* Saved passwords (including Wi-Fi passwords, through the Keychain)
* Health (HealthKit) and HomeKit data
* An almost complete history (within the retention period) of visited websites (Safari)
* Call history
* ...

Unencrypted backups contain less information. The most important items are:

* App data (photos, messages, documents, SQLite databases...)
* System metadata (known/scanned Wi-Fi networks, Bluetooth pairings, cached GPS locations...)

**In both cases, these backups are not perfect copies of the system at a given point in time.**
For more information on the differences between the two, see [Apple's documentation](https://support.apple.com/en-us/108353).

Here we will work on an **unencrypted backup**, to show that it is still possible to get information out of it. Both kinds are analysed the same way, so what I'm about to show you works on all of them!

Still, for decrypting a backup, I recommend the [HackTricks](https://hacktricks.wiki/en/generic-methodologies-and-resources/basic-forensic-methodology/ios-backup-forensics.html#acquiring--decrypting-the-backup-usb--finder--libimobiledevice) website.
___

## What a backup looks like

The backup used here comes from the `iForensics` challenge, available [on the Hackropole website](https://hackropole.fr/fr/challenges/forensics/fcsc2025-forensics-iforensics-1/).

Mine is compressed: `backup.tar.xz`

Once decompressed, it looks like this:

```bash
❯ tree backup | head
backup
├── 00
│   ├── 004250c6f2815c99912685c230f204b3fa7e2ff2
│   ├── 005cc965864ad5e6a4da3b1296509c0fbf7e5f37
│   └── 00c83ecd913aebb7396e2b456ecdcad4774f755f
├── 01
│   ├── 0113f67ef148a0da9cfce40fddf335320452691f
│   ├── 011c6d4209c1e744c08b0e6730cb4902d78e373d
│   ├── 012707a2ae34d77a28b16a9e443b780ea4e6b0aa
│   ├── 017eed5ca0dfc7058d0021721ef90c56bf8ad25b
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

There are many folders named with one hex byte, which matches the first byte of the names of the files they contain. Here is an example with the file names and types:

```bash
❯ file backup/a1/*
backup/a1/a155ac75fb260fafc9d610ccf64b684c75d56878: XML 1.0 document, ASCII text
backup/a1/a1715357ee24a6b1cb52f6e177dee5ced151c540: CoreAudio Format audio file version 1
backup/a1/a19c4e4c734846ef21afa0a48fbe0314415c14d2: CoreAudio Format audio file version 1
backup/a1/a1d12f563619539c9420b400d31bfe1916f2dd2d: CoreAudio Format audio file version 1
backup/a1/a1f9df410ad0904533f2b4971985b0d1880c4b2b: PDP-11 UNIX/RT ldp
```

As they are, these names mean nothing, but they make a lot more sense once you look at the `Manifest.db` file, which maps them back to the iOS file tree.

You can use `sqlitebrowser` to open the `Manifest.db` database:

![](images/pasted-image-20260913144021.png)

![](images/pasted-image-20260913143941.png)

Browsing the "Files" table gives you the ID of each file, which matches the file names in the backup. In the second-to-last column, flag 1 means it really is a file that can be read:

```bash
❯ file backup/00/*
backup/00/004250c6f2815c99912685c230f204b3fa7e2ff2: CoreAudio Format audio file version 1
backup/00/005cc965864ad5e6a4da3b1296509c0fbf7e5f37: Apple binary property list
backup/00/00c83ecd913aebb7396e2b456ecdcad4774f755f: Apple binary property list
```

Technically, this works fairly well, but isn't there a simpler way to analyse all this?

## iLEAPP

We will come across this tool more than once. It is recommended for getting started with iOS forensics because it is so easy to use, but we will see that it has its limits.

Technically, it parses the whole backup to find known artifacts and formats them so they are more comfortable to read.

### How to use it

Here is the command to run it on the decompressed backup:

```bash
❯ python3 ileapp.py -t itunes -i ./backup_folder -o /tmp/ileapp_output
```

___

Don't forget that if you have questions about iLEAPP's syntax, you can always refer to the [iLEAPP documentation](https://github.com/abrignoni/ILEAPP), or run:

```bash
python3 ileapp.py --help
```
___

Here is part of the information you get:
![](images/pasted-image-20260913211344.png)

Much prettier than `Manifest.db`!

#### Analysing the artifacts

There is far too much to look at here, so here are a few notable points:

You can find every **SAVED** message, along with the conversations:
![](images/pasted-image-20260913211452.png)

You can also, for example, geolocate the phone using known SSIDs:
![](images/pasted-image-20260915201155.png)
SSIDs are often unique, and most of the time they are listed on websites like [WiGLE](https://wigle.net/).

Of course, the possibilities are endless, and we will look at specific cases in the iForensics write-up, coming soon.
iLEAPP is a community project in which you can write your own scripts to parse artifacts. It's up to you to make it better!

### Browsing the file tree

If you can't find a specific file, iLEAPP may well have extracted it without showing it in its report. In that case, take a look at the `data` folder.

```bash
❯ tree /tmp/ileapp_output/iLEAPP_Output_2026-09-15_Tuesday_191831/data -d
/tmp/ileapp_output/iLEAPP_Output_2026-09-15_Tuesday_191831/data
└── private
    └── var
        ├── containers
        │   └── Shared
        │       └── SystemGroup
        │           └── systemgroup.com.apple.bluetooth
        │               └── Library
        │                   ├── Database
        │                   └── Preferences
        ├── mobile
        │   ├── Containers
        │   │   ├── Data
        │   │   │   ├── Application
        │   │   │   │   ├── com.apple.AppStore
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   ├── com.apple.ios.StoreKitUIService
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   ├── com.apple.mobilemail
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   ├── com.apple.mobilesafari
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   ├── com.apple.MobileSMS
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   ├── com.apple.PosterBoard
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   ├── com.burbn.instagram
        │   │   │   │   │   └── Library
        │   │   │   │   │       └── Preferences
        │   │   │   │   └── io.olvid.messenger
        │   │   │   │       └── Library
        │   │   │   │           └── Preferences
        │   │   │   └── PluginKitPlugin
        │   │   │       ├── com.apple.AppleMediaDiscovery.AMDEngagementExtension
        │   │   │       │   └── Documents
        │   │   │       └── com.apple.weather.poster
        │   │   │           └── Documents
        │   │   └── Shared
        │   │       └── AppGroup
        │   │           ├── 243LU875E5.groups.com.apple.podcasts


...
```

Keep in mind that these files are sorted by iLEAPP, so they are not 100% faithful to what you would find in the iPhone's actual file tree.
In most cases, the important information will be here and you won't need to look any further.

## Want to go further? Elegant Bouncer

This is useful in specific cases:
* iLEAPP is not updated quickly enough
* You want to take your investigation further
* Curiosity!

There is another option: [**ELEGANT BOUNCER**](https://github.com/msuiche/elegant-bouncer).

It rebuilds the whole iOS file tree from the data you have in the backup, using `Manifest.db`. Here is how to use it:

```bash
elegantbouncer --ios-extract backup --output /tmp/reconstructed
```

Yes, it is much less readable than iLEAPP, but the folder structure follows the iOS one, so you can rely on all the work available in the iPhone documentation and online.

___

Here is the second part of this article : ["Forensic iOS 2/3: Sysdiagnose"](/en/posts/forensic-ios-sysdiagnose/)