---
title: "Forensic iOS 2/3 : Sysdiagnose"
date: 2026-10-15
draft: false
author: ""
tags: ["forensic", "ios", "mobile"]
platform: "iOS"
toc: true
description: "Analyse Forensic sur iOS 2/3. Extraire des artefacts d'un sysdiagnose iPhone : processus, listing de fichiers et logs unifiés avec iLEAPP et unifiedlog_iterator."
---

Ce post est la suite du précédent ["Forensic iOS 1/3 : Backup"](/posts/forensic-ios-backup/) que je vous conseille d'aller lire avant celui-ci.
Dans ce premier post, nous avons analysé le backup d'un téléphone iOS et nous allons aujourd'hui passer au Sysdiagnose !

## Sysdiagnose
___
Un sysdiagnose est une sorte de capture des paramètres du mobile à un instant T.
Comparé à un backup, il ne donne pas une copie du disque du téléphone, mais bien l'état dans lequel se trouve le téléphone au moment de l'exécution. On pourrait le comparer à un dump de la mémoire vive, il contient notamment :
* Les processus en cours
* Les paramètres éphémères (réseau par exemple)
* L'état des applications (dont les applications supprimées)
* Les **logs**
* ...
___
Nous allons donc voir comment les analyser afin de trouver des informations intéressantes !

Contrairement à un backup, un sysdiagnose n'est pas généré en continu : il est déclenché ponctuellement. On en retrouve donc un dans quelques cas précis. Le plus courant est le **déclenchement manuel** par une combinaison de touches (sur un iPhone récent : les deux boutons de volume et le bouton latéral pressés brièvement en même temps). C'est pratique en forensic, car cela ne demande ni jailbreak ni opération lourde. On en trouve aussi fréquemment sur les appareils d'utilisateurs ayant contacté le **support Apple** : pour diagnostiquer un bug (Wi-Fi, batterie, Bluetooth...), Apple fait installer un profil de diagnostic qui en génère un. Une fois créé, le sysdiagnose se récupère dans `Réglages > Confidentialité > Analyse et amélioration > Données d'analyse`.

L'intérêt est donc qu'il s'agit d'un artefact **léger et rapide à obtenir** sur un appareil déverrouillé, là où un backup complet est bien plus lourd. C'est un bon réflexe de triage.

### iLEAPP

Vous pouvez, comme pour un backup, utiliser iLEAPP pour trouver des artefacts intéressants dans le sysdiagnose.

#### Utilisation

Ici très simple d'utilisation :
```bash
python3 ileapp.py -t tar -o /tmp/example_ios -i ./sysdiagnose_XXXX.XX.XX_XX-XX-XX-XXXX_iPhone-OS_iPhone_XXXXXX.tar.gz
```
Pour une archive tar.

___

N'oubliez pas que si vous vous posez des questions sur la syntaxe utilisée par iLEAPP, vous pouvez toujours vous référer à la [documentation de iLEAPP](https://github.com/abrignoni/ILEAPP). Ou en utilisant la commande :

```bash
python3 ileapp.py --help
```
___
En ouvrant l'`index.html` se trouvant dans `iLEAPP_Output_20XX-XX-XX_Friday_XXXXXX/_HTML/index.html`, vous avez accès à plein d'informations :

![Rapport HTML généré par iLEAPP](images/pasted-image-20260918114644.png)

Comme je l'ai dit précédemment, l'utiliser en parallèle des logs permet d'avoir plus d'informations sur les applications, comme celles désinstallées :

![Applications désinstallées retrouvées par iLEAPP](images/pasted-image-20260918114948.png)

Mais également les logs d'activation de ces applications :

![Logs d'activation des applications](images/pasted-image-20260918115054.png)
___
Il faut savoir qu'iLEAPP est bien moins développé pour ce qui est des sysdiagnose et que beaucoup de choses sont encore à faire, notamment du fait que c'est un artefact que l'on analyse moins souvent.
Je contribue d'ailleurs à l'amélioration de ce projet, comme vous pouvez le voir [dans mes pull requests =)](https://github.com/abrignoni/iLEAPP/pull/2197).

Compter seulement sur iLEAPP est parfois une erreur...

___

## Les processus

Il est possible de voir tous les processus qui étaient en train de s'exécuter dans chaque sysdiagnose avec le fichier `ps.txt` à la racine du sysdiagnose. C'est typiquement le genre d'information qu'un backup ne contient **pas** : un backup ne sauvegarde que des données persistantes (fichiers, bases, réglages), jamais l'état volatile du système au moment T.

Voici un exemple :

![Contenu du fichier ps.txt](images/pasted-image-20260920190714.png)

On peut lire les processus, le pourcentage de performances, mais surtout les différents exécutables avec leurs options. Nous verrons un exemple concret dans le write-up qui suit.

## Listes des fichiers

Un backup ne permet pas de retrouver l'ensemble des fichiers de l'appareil : iOS en exclut volontairement une grande partie (caches, binaires d'applications, certains fichiers système). Via `Manifest.db`, on ne voit donc que ce qui a été sauvegardé.

Certains sysdiagnoses, eux, contiennent dans `Library/Logs/CrashReporter/` un dossier `FilesystemMeta-<date>.fsmeta`. Il regroupe un listing (`.fslisting`) par volume monté (Data, Preboot, xART, etc.), avec les chemins et les métadonnées des fichiers présents à la date de la capture, y compris des fichiers absents d'un backup. À noter que ces fichiers ne sont pas présents dans tous les sysdiagnoses.

Pour ce qui est du contenu des fichiers, il n'y est pas ici. Cela peut tout de même donner des informations sur le système pour votre triage.

Voici un exemple de ligne de `private_var-*.fslisting` :

```text
------------------------------------------------------------------------------------------------
Size-On-Disk	File-Size	Compression	FS-Purgeable-Flags	mtime	Mode	UID	GID	Path
------------------------------------------------------------------------------------------------
147456	118482	-	0	1744038287	33188	501	501	/private/var/mobile/Containers/Data/Application/56D1E4F1-23B0-423D-9724-CDB891C49C44/Library/Caches/Logs/org.whispersystems.signal 2025-04-07--14-41-32-574.log
```

## Les logs

Attention, nous allons ici rentrer dans un autre détail important de l'analyse d'un sysdiagnose. Comme les processus et le listing de fichiers, l'archive de logs unifiés n'est **pas** présente dans un backup : c'est un artefact propre au sysdiagnose, et c'est justement ce qui en fait tout l'intérêt pour reconstituer une chronologie d'activité.

![Taille du dossier des logs dans le sysdiagnose](images/pasted-image-20260920204627.png)

Si vous êtes observateur, vous devez vous dire, sur cette image, qu'un dossier prend une grande partie de la taille du sysdiagnose, et qu'il doit donc contenir beaucoup d'informations.

En l'état, `system_logs.logarchive` est illisible, mais heureusement qu'il existe de talentueuses personnes pour nous aider à les lire.

### Unifiedlog_archive

Rendez-vous sur [ce projet open source](https://github.com/mandiant/macos-UnifiedLogs) de Mandiant, qui permet de télécharger l'outil `unifiedlog_iterator` qui permet de parser les logs de l'environnement Apple (Mac, iOS ou même Apple TV !).
Il permet notamment de passer de la version condensée des logs des iPhones à un fichier CSV lisible par des humains.
En voici un exemple :
```bash
❯ unifiedlog_iterator --mode log-archive -i ./sysdiagnose_2025.04.07_08-06-18-0700_iPhone-OS_iPhone_20A362/system_logs.logarchive -o output.csv -f csv
❯ head output.csv
```
```text  
Timestamp,Event Type,Log Type,Subsystem,Thread ID,PID,EUID,Library,Library UUID,Activity ID,Parent Activity ID,Category,Process,Process UUID,Message,Raw Message,Boot UUID,System Timezone Name  
2025-04-07T13:23:27.685Z,Log,Default,,120,0,0,/kernel,9399A1AFA8BF3315BAD8510F15926E82,0,0,,/kernel,9399A1AFA8BF3315BAD8510F15926E82,"PMRD: kIOMessageCanSystemSleep[65] to com.apple.plugin.IOgPTPPlugin  
","PMRD: %s[%u] to %s  
",3DB33DA9FEE547569C582B762DCF13C7,Pacific  
2025-04-07T13:23:27.685Z,Log,Default,,120,0,0,/System/Library/Extensions/IOgPTPPlugin.kext/IOgPTPPlugin,7DB42D3752B63C53BBC419BF8C47F9E8,0,0,,/kernel,9399A1AFA8BF3315BAD8510F15926E82,  IOTimeSyncTimeSyncTimePort(0x74428b3fca7  
90008): Can System Sleep,  %s(%s): Can System Sleep,3DB33DA9FEE547569C582B762DCF13C7,Pacific  
2025-04-07T13:23:27.685Z,Log,Default,,45805,0,0,/System/Library/Extensions/AppleEmbeddedAudio.kext/AppleEmbeddedAudio,CAAD172CCEC434D18C3B3F4A355AF322,0,0,,/kernel,9399A1AFA8BF3315BAD8510F15926E82,"AppleAOPInput _setPowerStag  
e:1143 Set PowerStage (7 -> 1)  
","%s %s:%d Set PowerStage (%d -> %d)  
",3DB33DA9FEE547569C582B762DCF13C7,Pacific  
2025-04-07T13:23:27.685Z,Log,Default,,120,0,0,/kernel,9399A1AFA8BF3315BAD8510F15926E82,0,0,,/kernel,9399A1AFA8BF3315BAD8510F15926E82,"PMRD: trace point 0x31 msgType 0xFFFFFFFFE0000270 detail 0x00003A98  
","PMRD: trace point 0x%02x msgType 0x%x detail 0x%08x
```
Ce fichier CSV est parfois assez long à lire, car il comprend l'entièreté des logs à partir d'un certain moment (cela dépend du temps de rétention de l'appareil).
Vous pouvez donc l'importer dans un viewer de logs (TimeSketch...) ou le parser avec des grep. C'est ce que j'ai fait pour le prochain write-up.
Si vous voulez plus d'informations sur le format des logs iOS, vous en trouverez dans ce [repository GitHub](https://github.com/libyal/dtformats/blob/main/documentation/Apple%20Unified%20Logging%20and%20Activity%20Tracing%20formats.asciidoc) (il documente plusieurs formats de fichiers peu documentés, gardez-le de côté...).
___
Nous avons fini la partie apprentissage. Bien entendu, je ne couvre pas l'entièreté de ce que vous pouvez observer avec un backup ou un sysdiagnose d'un téléphone iOS.
Cela vous donne tout de même une bonne base pour commencer.