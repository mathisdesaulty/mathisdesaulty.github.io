---
title: "Forensic iOS 3/3 — FCSC: iForensic"
date: 2026-12-18
draft: false
tags: ["FCSC", "forensic", "iOS", "iLEAPP", "hackropole"]
categories: ["Hard"]
summary: "Write-up of the FCSC iForensic series: analysing an iTunes backup and a sysdiagnose from a compromised iPhone."
---

This post follows the previous ones, ["Forensic iOS 1/3: Backup"](/en/posts/forensic-ios-backup/) and ["Forensic iOS 2/3: Sysdiagnose"](/en/posts/forensic-ios-sysdiagnose/), which I recommend reading first.
In those posts, we analysed the backup and the sysdiagnose of an iPhone. Now let's put what we saw into practice!


## iCrash

___
> It seems a flag is hidden where crashes are stored on the phone…
___

This one, I promise you can find on your own :)

## iDevice
___

> To begin, find some information of interest about the phone: the iOS version and the phone's model identifier.

___

For now, we will rely on iLEAPP as little as possible.

In the backup, the `Info.plist` file is a readable XML file, so we can extract information from it:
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
So the flag is: `FCSC{iPhone12,3|20A362}`
## iWiFi
___

> Next, find some more information of interest about the phone: the SSID and BSSID of the WiFi network the phone is connected to, as well as the iCloud account linked to the phone.

___
Now we can start using iLEAPP.
Here we use the `itunes` type:
```bash
python3 /home/mathis/Documents/tools/iLEAPP/ileapp.py -t itunes -i /home/mathis/Documents/ctf/hackropole/icrash/backup -o /tmp/ileapp_output
```
### WiFi part
Among the WiFi networks the phone has connected to, we have:
![](images/pasted-image-20260922154855.png)

That gives us the first two parts of the flag, made of the SSID and BSSID of the only known WiFi network: `FCSC{FCSC|66:20:95:6c:9b:37`.
### iCloud part
I assumed this information could be found in several places. The first one I found is the account used to install applications:
![](images/pasted-image-20260922155321.png)
So we can try the full flag: `FCSC{FCSC|66:20:95:6c:9b:37|robertswigert@icloud.com}`
## iTreasure
___
> Before handing the phone over to customs, its owner had time to send a treasure. Find this treasure.

___
Using iLEAPP, we get the messages in clear text under "SMS & iMessages":
![](images/pasted-image-20260922160651.png)
And scrolling down:
![](images/pasted-image-20260922160709.png)
There is a small error here (probably because it is a HEIC file), but the image can be found in the `_HTML` folder:
![](images/pasted-image-20260922160932.png)
## iNvisible
___
> It seems a message could not be sent… Find the recipient of this message.

___
Strangely, iLEAPP does not show messages that failed to send. So, as seen before, we can use `elegantbouncer` to get to the messages database:

```bash
elegantbouncer --ios-extract backup --output /tmp/reconstructed
find /tmp/reconstructed | grep sms.db
```

Which gives us this file:
```text
/tmp/reconstructed/HomeDomain/Library/SMS/sms.db
```

We can then open it with your favourite SQL database tool, `sqlitebrowser` in my case:
![](images/pasted-image-20260922195805.png)

In the chats, we can see that a conversation took place with `kristy.friedman@outlook.com`, but it has no last-read date, probably because nothing was sent.

So the flag is: `FCSC{kristy.friedman@outlook.com}`
## iBackdoor 1/2
___

> You continue your analysis to find the _backdoor_ on the phone. You end up realising that an application is compromised and that the phone was infected at the time of collection… Find the identifier of the compromised application as well as the process identifier (_PID_) of the _malware_.

___
To detect a backdoor, the first thing I think of is the processes that were running on the phone. Luckily, we have a sysdiagnose, which contains the `ps.txt` file, which iLEAPP can parse.

Going through the process tree, we find some base64 in the arguments. That is strange coming from the Signal application, given that we saw earlier that it had been uninstalled:
![](images/pasted-image-20260922201114.png)

We can then decode this base64 string:

![](images/pasted-image-20260922201242.png)

![](images/pasted-image-20260922201304.png)

It opens a connection to an arbitrary port on the IP address `98.66.154.235`, which looks a lot like a backdoor.

With the information on that line, we can build the flag: `FCSC{org.whispersystems.signal|344}`.
## iBackdoor 2/2
___
> Now that you know which application was compromised, find out how the attacker obtained the legitimate application prior to the infection.
>
> You will need to find:
>
> - The identifier of the application used to obtain the legitimate application;
> - The path used to store the legitimate application;
> - The uninstall date of the legitimate application (in local time).
___

First, among the uninstalled applications, I found `TrollDecrypt` several times. It decrypts iOS applications, notably in order to exploit them, and it can only be installed through the `TrollStore` application:

![](images/pasted-image-20260922213117.png)

So we can assume this is the application that was used to exploit Signal. Its identifier is `com.fiore.trolldecrypt`.

Now we need to find a file containing this decrypted version of Signal.
Luckily, this sysdiagnose contains `FilesystemMeta` files which (as described [in part 2](/en/posts/forensic-ios-sysdiagnose/)) list the files present on the phone's storage.
We can then run a quick search in the `private_var-dev_disk1s2.fslisting` file, which lists the files on the phone's `/private/var` partition:
```bash
cat private_var-dev_disk1s2.fslisting | grep Signal | grep Troll
```
```text
66605056        66603101        -       0       1744033541      33188   501     501     /private/var/mobile/Library/TrollDecrypt/decrypted/Signal_7.53_decrypted.ipa
```

We directly find the `.ipa` (for _iOS App Store Package_), and the uninstall date is in iLEAPP's "uninstalled applications" section:

![](images/pasted-image-20260922213143.png)
## iC2
___
> Find the name of the malicious tool deployed on the phone, as well as the protocol, IP address and port used to communicate with the C2 server.
___
To understand a bit better, we need to research what we found earlier.
First, in the processes:
![](images/pasted-image-20260922202413.png)

Linked to Signal, we see [Mussel](https://github.com/UrbanCompass/Mussel), an executable used notably by SeaShell for post-exploitation on iOS and macOS.
SeaShell is often installed through **TrollStore**, just like **TrollDecrypt**.
So it is very likely that it was used on this phone and that it created this backdoor with *Mussel*.
We already know the protocol, IP address and port: `tcp://98.66.154.235:29552`. So we have the flag: `FCSC{SeaShell|TCP|98.66.154.235|29552}`.
## iCompromise

> To wrap up your analysis, find the initial infection vector.
> You will need to identify:
> - the vulnerability used (CVE number);
> - the date of the initial infection (in UTC, without seconds).

We know that TrollStore was installed on the device (TrollDecrypt, used to decrypt Signal, depends on it).
Searching for the vulnerabilities exploited to install TrollStore, we quickly find [TrollRestore](https://github.com/JJTech0130/TrollRestore), which exploits **CVE-2024-44252**.
This vulnerability abuses Apple's backup management service (MobileBackup) to modify protected system files: a forged backup replaces the binary of a system app with TrollHelper, which then installs TrollStore.

We start by exporting the logs with the following command:

```bash
❯ unifiedlog_iterator --mode log-archive -i ./sysdiagnose_2025.04.07_08-06-18-0700_iPhone-OS_iPhone_20A362/system_logs.logarchive -o output.csv -f csv
```

In these logs, we spot suspicious activity around `com.apple.mobilebackup2`:

```csv
462009:2025-04-07T13:39:20.370Z,...,user/501/com.apple.mobilebackup2 [1036],...,xpcproxy spawned with pid 1036,,3DB33DA9FEE547569C582B762DCF13C7,Pacific
466045:2025-04-07T13:39:20.392Z,...,user/501/com.apple.mobilebackup2 [1036],...,Successfully spawned BackupAgent2[1036] because ipc (mach),,3DB33DA9FEE547569C582B762DCF13C7,Pacific
470653:2025-04-07T13:39:21.879Z,...,user/501/com.apple.mobilebackup2 [1036],...,exited due to exit(0),,3DB33DA9FEE547569C582B762DCF13C7,Pacific
510325:2025-04-07T13:40:25.753Z,...,user/501/com.apple.mobilebackup2,...,service state: spawn scheduled,,3DB33DA9FEE547569C582B762DCF13C7,Pacific
510342:2025-04-07T13:40:25.766Z,...,user/501/com.apple.mobilebackup2 [1044],...,Successfully spawned BackupAgent2[1044] because ipc (mach),,3DB33DA9FEE547569C582B762DCF13C7,Pacific
513789:2025-04-07T13:40:27.135Z,...,user/501/com.apple.mobilebackup2 [1044],...,exited due to exit(0),,3DB33DA9FEE547569C582B762DCF13C7,Pacific
805529:2025-04-07T13:40:54.077Z,...,remoted,...,Registered remoted service: com.apple.mobilebackup2.shim.remote,...,9B490BD953AF4EFFA953CBB28A590182,Pacific
```

We notice abnormal use of `com.apple.mobilebackup2`: the backup/restore service is triggered from a computer connected over USB (`shim.remote`).

Why this is suspicious:
- **BackupAgent2 only runs for about 1.4 s**, whereas a real backup takes minutes. This matches a small forged backup.
- **The phone reboots right afterwards**: the Boot UUID changes from `3DB33DA9…` to `9B490BD9…`. A restore ends with a reboot; a backup does not.
- **TrollStore and TrollDecrypt are used in the following minutes** (13:45), which you can check in iLEAPP.

```text
FCSC{CVE-2024-44252|2025-04-07 13:40}
```
