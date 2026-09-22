# CMK HRMS - Enterprise User Credentials & Access Directory

This document contains the official differentiated login credentials for all **289 personnel** in the **CMK HRMS (Human Resource Management System)**.

> **Security & Authentication Notice:**
> - Every user can log in with **either their Corporate Work Email OR their numeric Employee Code**.
> - Password for all regular employees and team members is uniformly set to: `Employee@2026`.
> - Employees without an existing personal email have been provisioned corporate email addresses under the format: `<empcode>@cmk.com`.
> - Sessions are protected via JWT tokens and bcrypt password hashes in the active MySQL database.

---

## 1. Primary Differentiated Role Credentials

| Role | Name & Title | Login ID (Work Email) | Alt Login (Code) | Password | Employee Code | Department | Access Scope |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Super Admin** | Ghanshyambhai Chovatiya *(Director)* | `admin@cmkindia.com` | `DIR-111` | `SuperAdmin@2026` *(or `Employee@2026`)* | `DIR-111` | Management | Full Enterprise Control, RBAC Suite, System Settings, Working Sites, Audit Logs |
| **HR Manager** | Riddhi Yogesh Puranik *(HR & Admin)* | `career@cmkindia.com` | `1045` | `HRManager@2026` *(or `Employee@2026`)* | `1045` | HR & Admin | Full 289 Employee Directory, Salary/PF Config, Stage 2 Leave Approvals, Recruitment & ATS |
| **Dept Manager** | Deshani Nikunj Ashokbhai *(Manager)* | `nikunjdesani24@gmail.com` | `8` | `DeptManager@2026` *(or `Employee@2026`)* | `8` | Purchase | Squad Roster, Stage 1 Leave Sign-offs, Attendance Oversight, Team Task Delegation |
| **Employee (ESS)** | Ronak Rajeshbhai Chavda *(Sr Executive)* | `chavadaronak51446@gmail.com` | `12` | `Employee@2026` | `12` | Account | Personal Portal (ESS), Colleagues Directory, Geofenced Punch-in, Payslip Downloads |

---

## 2. Department Managers Directory (Operations & Approvals)

Department managers can view their direct squad roster, oversee team attendance, and approve **Stage 1 Leave Requests** for their respective teams.

| Department | Manager Name | Login ID (Work Email) | Alt Code | Password | Employee Code |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Purchase** | Deshani Nikunj Ashokbhai | `nikunjdesani24@gmail.com` | `8` | `Employee@2026` *(or `DeptManager@2026`)* | `8` |
| **Dispatch** | Rathod Aavesh Sazidbhai | `aveshrathod575@gmail.com` | `71` | `Employee@2026` *(or `DeptManager@2026`)* | `71` |
| **QC / QA** | Jayeshkumar Premajibhai Chaudhari | `jpchaudhari2014@gmail.com` | `16` | `Employee@2026` *(or `DeptManager@2026`)* | `16` |
| **Production** | Malaviya Nitinkumar Vishnubhai | `nitinmalaviya3303@gmail.com` | `2` | `Employee@2026` *(or `DeptManager@2026`)* | `2` |
| **Production** | Pipalava Achyut Jivrajbhai | `ajpiplava@gmail.com` | `4` | `Employee@2026` *(or `DeptManager@2026`)* | `4` |
| **Store** | Babariya Vipul Babubhai | `vipool.babariya@gmail.com` | `14` | `Employee@2026` *(or `DeptManager@2026`)* | `14` |
| **NPD** | Haresh Viradiya | `hareshviradiya4@gmail.com` | `86` | `Employee@2026` *(or `DeptManager@2026`)* | `86` |
| **Sales & Marketing** | Daxini Charmi Bharatbhai | `daxinicharmi@gmail.com` | `2016` | `Employee@2026` *(or `DeptManager@2026`)* | `2016` |
| **Sales & Marketing** | Dheeraj Kashyap | `dhreerajcmkindia@gmail.com` | `10003` | `Employee@2026` *(or `DeptManager@2026`)* | `10003` |
| **IT** | Mehta Yagnik Natvarkumar | `yagnikmehta5@gmail.com` | `127` | `Employee@2026` *(or `DeptManager@2026`)* | `127` |
| **Account** | Raviraj Mandaliya | `ravirajpsoni@gmail.com` | `10019` | `Employee@2026` *(or `DeptManager@2026`)* | `10019` |

---

## 3. Complete All-Employees Credentials Directory (289 Active Personnel)

Every employee listed below can sign in using **either their Login ID (Work Email) or Employee Code** with password: **`Employee@2026`**.

| # | Code | Full Name | Login ID (Work Email) | Password | Department | Designation | Role | Branch Plant |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| 1 | `DIR-111` | **Ghanshyambhai Chovatiya** | `admin@cmkindia.com` | `SuperAdmin@2026` | MANAGEMENT | Director & Super Administrator | `super_admin` | Head Office |
| 2 | `12` | **Ronak Rajeshbhai Chavda** | `chavadaronak51446@gmail.com` | `Employee@2026` | ACCOUNT | SR EXECUTIVE | `employee` | Head Office |
| 3 | `8` | **Deshani Nikunj Ashokbhai** | `nikunjdesani24@gmail.com` | `Employee@2026` | PURCHASE | MANAGER | `department_manager` | Head Office |
| 4 | `2002` | **Niraj Yadav** | `ny21734@gmail.com` | `Employee@2026` | DISPATCH | OFFICE EXECUTIVE | `employee` | Indore |
| 5 | `16` | **Jayeshkumar Premajibhai Chaudhari** | `jpchaudhari2014@gmail.com` | `Employee@2026` | QC_QA | MANAGER | `department_manager` | Head Office |
| 6 | `1514` | **vikas surani** | `emp1514@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 7 | `1517` | **Ramanand** | `emp1517@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 8 | `2` | **Malaviya Nitinkumar Vishnubhai** | `nitinmalaviya3303@gmail.com` | `Employee@2026` | PRODUCTION | OPERATION HEAD | `department_manager` | Head Office |
| 9 | `22` | **Chavda Dhanjibhai Manjibhai** | `emp22@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 10 | `17` | **Kadvani Sureshbhai Khodabhai** | `emp17@cmkindia.com` | `Employee@2026` | PRODUCTION | TECHNICIAN | `employee` | Head Office |
| 11 | `3` | **Chovatiya Vipulbhai Gordhanbhai** | `emp3@cmkindia.com` | `Employee@2026` | PRODUCTION | SUPERVISOR | `employee` | Head Office |
| 12 | `21` | **Jentibhai Ukabhai Dafda** | `emp21@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 13 | `15` | **Khuman Bhargav mansukhbhai** | `bhargavkhuman97@gmail.com` | `Employee@2026` | STORE | HELPER | `employee` | Head Office |
| 14 | `4` | **Pipalava Achyut Jivrajbhai** | `ajpiplava@gmail.com` | `Employee@2026` | PRODUCTION | MANAGER | `department_manager` | Head Office |
| 15 | `18` | **Kadvani Sureshbhai AKA harshad** | `emp18@cmkindia.com` | `Employee@2026` | PRODUCTION | TECHNICIAN | `employee` | Head Office |
| 16 | `2001` | **Aasutosh Barve** | `barveaashu@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Indore |
| 17 | `31` | **Tulshi Mahto** | `emp31@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 18 | `57` | **Zarda Jitendrabhai Lakhmanbhai** | `emp57@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 19 | `35` | **Sarvaiya Rameshbhai Tapubhai** | `emp35@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 20 | `19` | **Surani Pankajbhai Baghjibhai** | `emp19@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 21 | `75` | **Bharadiya Dinesh Nanji bhai** | `emp75@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 22 | `2013` | **Atendra SIngh Jadon** | `atendrajadon554@gmail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Jaipur |
| 23 | `138` | **Bareya Jayantibhai Chanabhai** | `emp138@cmkindia.com` | `Employee@2026` | PRODUCTION | TECHNICIAN | `employee` | Head Office |
| 24 | `71` | **Rathod Aavesh Sazidbhai** | `aveshrathod575@gmail.com` | `Employee@2026` | DISPATCH | MANAGER | `department_manager` | Head Office |
| 25 | `94` | **Jadav Vipul** | `emp94@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 26 | `111` | **Ghanshyambhai Chovatiya** | `emp111@cmkindia.com` | `SuperAdmin@2026` | MANAGEMENT | DIRECTOR | `super_admin` | Head Office |
| 27 | `134` | **Surani Chhaganbhai Damjibhai** | `emp134@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 28 | `74` | **Bharadiya Keshubhai Nanjibhai** | `emp74@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 29 | `2009` | **Dipendra Singh Jadon** | `dipen.sinjadon@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Jaipur |
| 30 | `10014` | **Bhautik Gondaliya** | `gondaliyabhautik069@gmail.com` | `Employee@2026` | PRODUCTION | SUPERVISOR | `employee` | Head Office |
| 31 | `10019` | **Raviraj Mandaliya** | `ravirajpsoni@gmail.com` | `Employee@2026` | ACCOUNT | MANAGER | `department_manager` | Head Office |
| 32 | `10020` | **Shankar Gaikwad** | `yash3848@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Pune |
| 33 | `136` | **Kathiriya Bhavin Mansukhbhai** | `bhavinkathiriya6@gmail.com` | `Employee@2026` | QC_QA | EXECUTIVE | `employee` | Head Office |
| 34 | `14` | **Babariya Vipul Babubhai** | `vipool.babariya@gmail.com` | `Employee@2026` | STORE | MANAGER | `department_manager` | Head Office |
| 35 | `9` | **Mahesh Dhirubhai Shiyal** | `shiyalmahesh1992@gmail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Head Office |
| 36 | `2004` | **Adesara Hiteshbhai Dineshbhai** | `hiteshadeshra435@gmail.com` | `Employee@2026` | PURCHASE | EXECUTIVE | `employee` | Head Office |
| 37 | `10024` | **Varun Dave** | `varunhdave@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 38 | `10006` | **Kiran H** | `kiranrocky41@gmail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Bangaluru |
| 39 | `33` | **Sarvaiya Lakhabhai manjibhai** | `emp33@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 40 | `2007` | **Chaudhary Amit Teluram** | `amitchaudhary232636@gmail.com` | `Employee@2026` | SALES_MARKETING | Senior BDE | `employee` | Faridabad |
| 41 | `70` | **Surani Santosh laljibhai** | `emp70@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 42 | `1044` | **Jekhaliya Milan Dineshbhai** | `milanthakor63838@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 43 | `120` | **Jadav Mahesh Jentilal** | `emp120@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 44 | `86` | **Haresh Viradiya** | `hareshviradiya4@gmail.com` | `Employee@2026` | NPD | MANAGER | `department_manager` | Head Office |
| 45 | `1412` | **Anand Kumar** | `anandyadav02122@gmail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Pune |
| 46 | `1405` | **Lallan** | `emp1405@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 47 | `1416` | **Sanjay Surani** | `emp1416@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 48 | `1423` | **Jay Dhamecha** | `jaydhamechaj@gmail.com` | `Employee@2026` | SALES_MARKETING | Executive Export | `employee` | Head Office |
| 49 | `1424` | **Saurabh Keshari** | `saurabhcacz@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 50 | `10009` | **Nilesh Vadhvana** | `vadhvananilesh78@gmail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Head Office |
| 51 | `10008` | **Raj Meravda** | `emp10008@cmkindia.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Head Office |
| 52 | `2026` | **Shankit Kumar** | `emp2026@cmkindia.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Faridabad |
| 53 | `1420` | **Meet Gohel** | `gohelmeet475@gmail.com` | `Employee@2026` | SALES_MARKETING | SALES COORDINAOR | `employee` | Head Office |
| 54 | `10004` | **Aakash Sabhavath** | `aakash.sabhavath@cmkindia.com` | `Employee@2026` | SALES_MARKETING | Assistant Manager | `department_manager` | Head Office |
| 55 | `1515` | **munna kumar** | `emp1515@cmkindia.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 56 | `145` | **Nikunj Gamara** | `emp145@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 57 | `10017` | **Dharam Maheta** | `mehtadharam4@gmail.com` | `Employee@2026` | ACCOUNT | EXECUTIVE | `employee` | Head Office |
| 58 | `10018` | **Devesh Singala** | `deveshsingala123@gmail.com` | `Employee@2026` | MANAGEMENT | EA | `employee` | Head Office |
| 59 | `1046` | **Kalasariya Tejas Dulabhai** | `kalsariyatejas6982@gmail.com` | `Employee@2026` | SALES_MARKETING | SALES COORDINAOR | `employee` | Head Office |
| 60 | `2010` | **Maheta Yash Bharatbhai** | `eacmkindia123@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 61 | `10011` | **Meet Vank** | `meetvank50@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 62 | `1428` | **Prakash Solanki** | `emp1428@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 63 | `1418` | **Mahabir Chaudhari** | `emp1418@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 64 | `1429` | **Sureshbhai Sarvaiya** | `emp1429@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 65 | `10013` | **Vasu Parsaniya** | `vasuparsaniya22@gmail.com` | `Employee@2026` | SALES_MARKETING | Executive Export | `employee` | Head Office |
| 66 | `10016` | **Jainish Khandhar** | `jainishkhandhar01@gmail.com` | `Employee@2026` | IT | EXECUTIVE | `employee` | Head Office |
| 67 | `10010` | **Bijal Chauhan** | `bijalchohan310@gmail.com` | `Employee@2026` | QC_QA | TECHNICIAN | `employee` | Head Office |
| 68 | `1427` | **Jatin Dharajiya** | `emp1427@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 69 | `10025` | **Karan Kateliya** | `karankateliya53@gmail.com` | `Employee@2026` | SALES_MARKETING | Executive Export | `employee` | Head Office |
| 70 | `1419` | **Bablu Kumar** | `emp1419@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 71 | `10026` | **Jagadish Bhaliya** | `itsmeakshay07@gmail.com` | `HRManager@2026` | HR _ADMIN | EXECUTIVE | `hr_manager` | Head Office |
| 72 | `1417` | **Vijay Makwana** | `emp1417@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 73 | `1425` | **Lalmohar Bin** | `emp1425@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 74 | `10003` | **Dheeraj Kashyap** | `dhreerajcmkindia@gmail.com` | `Employee@2026` | SALES_MARKETING | Assistant Manager | `department_manager` | Head Office |
| 75 | `1433` | **Brajesh Chioudhary** | `emp1433@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 76 | `10022` | **Yogesh Sangani** | `emp10022@cmkindia.com` | `Employee@2026` | MANAGEMENT | Project Manager | `department_manager` | Head Office |
| 77 | `2012` | **Hitesh Suresh Bandale** | `bendalehitesh88@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Pune |
| 78 | `2015` | **G shrinath** | `sribalaji3136@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Bangaluru |
| 79 | `1426` | **Banti Kumar** | `emp1426@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 80 | `1432` | **Kyamuddin Ansari** | `emp1432@cmkindia.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 81 | `1404` | **Sahil Dudhraijya** | `emp1404@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 82 | `1403` | **Jignaben Dudhraijya** | `emp1403@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 83 | `1402` | **Raghubir Chaudhary** | `emp1402@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 84 | `1401` | **Hariom** | `emp1401@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 85 | `1414` | **Yashrajsinh Zala** | `ynzala1029@gmail.com` | `Employee@2026` | ACCOUNT | EXECUTIVE | `employee` | Head Office |
| 86 | `37` | **Sarvaiya Jyotshnaben Manjibhai** | `emp37@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 87 | `49` | **Trivedi Minaben Kalpeshbhai** | `emp49@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 88 | `1431` | **Laxmiben Rathod** | `emp1431@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 89 | `1101` | **Sonalben Rahulbhai Maru** | `emp1101@cmkindia.com` | `HRManager@2026` | HR _ADMIN | SR EXECUTIVE | `hr_manager` | Head Office |
| 90 | `1430` | **Tara Rathod** | `emp1430@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 91 | `10021` | **Mansi Makadiya** | `mansimakadiya88@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 92 | `41` | **Sagathiya rekhaben chhaganbhai** | `emp41@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 93 | `38` | **Surani Chetnaben Pankajbhai** | `emp38@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 94 | `1024` | **Gadhetharia Urvishaben Ramnikbhai** | `urvipatel44443@gmail.com` | `Employee@2026` | MANAGEMENT | EA | `employee` | Head Office |
| 95 | `1002` | **Daxini Charmi Bharatbhai** | `charmidaxini239@gmail.com` | `Employee@2026` | SALES_MARKETING | MANAGER | `department_manager` | Head Office |
| 96 | `76` | **Surani Ritaben Vipul bhai** | `emp76@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 97 | `100` | **Rathod Bhanuben Maljibhai** | `emp100@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 98 | `47` | **Bharadiya Pujaben Dineshbhai** | `emp47@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 99 | `46` | **Bharadiya Anuben Keshubhai** | `emp46@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 100 | `40` | **Ratadiya Bhanuben Shaileshbhai** | `emp40@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 101 | `1004` | **Bhakti Prafulbhai Tank** | `bhaktitank1@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 102 | `1045` | **Riddhi Yogesh Puranik** | `career@cmkindia.com` | `HRManager@2026` | HR _ADMIN | EXECUTIVE | `hr_manager` | Head Office |
| 103 | `10007` | **Surbhi Gondaliya** | `surbhigondaliya2410@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 104 | `1003` | **Malani Hezal Hiteshbhai** | `hezalmalani1812@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 105 | `1016` | **Gajera Manali Pravinbhai** | `manali.gajera25@gmail.com` | `Employee@2026` | SALES_MARKETING | GRAPHIC DESIGN EXECUTIVE | `employee` | Head Office |
| 106 | `10023` | **Janki Joshi** | `meshiyajanki7@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 107 | `117` | **Makwana Shobhana ben Jayesh bhai** | `emp117@cmkindia.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 108 | `1007` | **Ridham Dilipbhai Gohel** | `ridhagohil14@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 109 | `174` | **Surani Sanjay Chaganbhai** | `174@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 110 | `24` | **Babloo Kumar** | `24@cmk.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 111 | `10005` | **Chirag** | `chirag.24m@iimranchi.ac.in` | `Employee@2026` | SALES_MARKETING | MANAGER | `department_manager` | Head Office |
| 112 | `10001` | **Ravi Khansi** | `10001@cmk.com` | `Employee@2026` | PURCHASE | MANAGER | `department_manager` | Head Office |
| 113 | `1516` | **anup Gupta** | `1516@cmk.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 114 | `1518` | **Upendra Bin** | `1518@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 115 | `127` | **Mehta Yagnik Natvarkumar** | `yagnikmehta5@gmail.com` | `Employee@2026` | IT | MANAGER | `department_manager` | Head Office |
| 116 | `131` | **Surani Rohit Muneshbhai** | `131@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 117 | `113` | **Raj Chandubhai Mervada** | `rajmeravda@gmail.com` | `Employee@2026` | DISPATCH | HELPER | `employee` | Head Office |
| 118 | `122` | **Kyamuddin Ansari** | `122@cmk.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 119 | `123` | **Suraj Mishra** | `123@cmk.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 120 | `2014` | **B Bhagya Raj** | `bhagyaraj5023@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 121 | `2011` | **Vishal Dhaniram Pipre** | `2011@cmk.com` | `Employee@2026` | SALES_MARKETING | EXECUTIVE | `employee` | Head Office |
| 122 | `107` | **Ravi Mevada** | `107@cmk.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 123 | `103` | **Sahil Maheshbhai Katariya** | `spatel89867@gmail.com` | `Employee@2026` | ACCOUNT | EXECUTIVE | `employee` | Head Office |
| 124 | `1100` | **Kishan Viradia** | `1100@cmk.com` | `Employee@2026` | IT | EXECUTIVE | `employee` | Head Office |
| 125 | `1057` | **Hadvani Diyaben Virendrabhai** | `1057@cmk.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 126 | `118` | **Munna Sah** | `118@cmk.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 127 | `121` | **Berani Rajeshkumar Mohanbhai** | `121@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 128 | `10028` | **Pritam Sharma** | `10028@cmk.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Indore |
| 129 | `105` | **Chhotu Thakur** | `105@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 130 | `115` | **Ravindrapari Jaysukhpari Goswami** | `ravigoswami521@gmail.com` | `Employee@2026` | HR _ADMIN | EXECUTIVE | `employee` | Head Office |
| 131 | `116` | **Baraiya Jaydeep Nathubhai** | `116@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 132 | `82` | **Shivnarayan Bin** | `82@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 133 | `84` | **Dharajiya Jatin Manasukhbhai** | `84@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 134 | `10015` | **Ramesh Valjibhai Khimsuriya** | `ramesh.khimsuriya532004@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 135 | `10012` | **Rahul Khimjibhai Boricha** | `rahulboricha007@gmail.com` | `HRManager@2026` | HR _ADMIN | MANAGER | `hr_manager` | Head Office |
| 136 | `99` | **Parabatani Ajay Bachubhai** | `99@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 137 | `1053` | **Harsoda viraj mahendrabhai** | `virajharsoda3839@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 138 | `108` | **Rachheya Bin** | `108@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 139 | `104` | **Roshan Thakur** | `104@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 140 | `106` | **Suman Ray** | `106@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 141 | `77` | **Naresh Sarvaiya** | `77@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 142 | `10002` | **Mhir Prafulbhai Chothani** | `10002@cmk.com` | `Employee@2026` | SALES_MARKETING | Executive Export | `employee` | Head Office |
| 143 | `98` | **Gohel VipulBhai Madhabhai** | `98@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 144 | `1052` | **Darshit Hiteshbhai Parmar** | `parmardarshit13@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 145 | `109` | **Bhagomati Devi** | `109@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 146 | `110` | **Kamlesh Premjibhai Parmar** | `kamleshparmar@gmail.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 147 | `114` | **Rohit Rajeshbhai Chauhan** | `114@cmk.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 148 | `73` | **Sakariya Jayeshbhai** | `73@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 149 | `92` | **Gauswami Hitenbhai** | `92@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 150 | `88` | **Dinesh Kumar** | `88@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 151 | `90` | **Mohd Nafis** | `90@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 152 | `91` | **Shashikant** | `91@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 153 | `1051` | **Mahesh Bachubhai Bamaniya** | `bamniyamahesh128@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 154 | `87` | **Ramnath** | `87@cmk.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 155 | `89` | **Karan** | `89@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 156 | `97` | **Kuldeep** | `97@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 157 | `93` | **Harsh** | `93@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 158 | `96` | **Bhavikkumar Rajendrakumar Ratanpara** | `bhavikratanpara997@mail.com` | `Employee@2026` | ACCOUNT | MANAGER | `department_manager` | Head Office |
| 159 | `1050` | **Ayush Rameshbhai Domadiya** | `ayushdomadiya1144@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 160 | `4002` | **Satishbhai** | `4002@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 161 | `1042` | **Pansuriya Smit Jitendrabhai** | `1042@cmk.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 162 | `1047` | **Shyam Amit Makadia** | `makadiashyam03@gmail.com` | `Employee@2026` | SALES_MARKETING | Executive Export | `employee` | Head Office |
| 163 | `83` | **Bharadiya Khodabhai Mavjibhai** | `83@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 164 | `2023` | **Chaman Kumar** | `2023@cmk.com` | `Employee@2026` | DISPATCH | HELPER | `employee` | Faridabad |
| 165 | `140` | **Dafda Vishal** | `140@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 166 | `1413` | **Raj Manojbhai Kariya** | `kariyar629@gmail.com` | `Employee@2026` | SALES_MARKETING | SALES COORDINAOR | `employee` | Head Office |
| 167 | `2022` | **Nagaraju** | `2022@cmk.com` | `Employee@2026` | DISPATCH | HELPER | `employee` | Bangaluru |
| 168 | `10027` | **Sawan Kiritkumar Kamdar** | `savsan00@gmail.com` | `Employee@2026` | MANAGEMENT | EA | `employee` | Head Office |
| 169 | `137` | **Baraiya Sagar Nathubhai** | `137@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 170 | `141` | **Ram Kishan** | `141@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 171 | `144` | **Vivekkumar Hareshbhai nariya** | `viveknariya3838@gmail.com` | `Employee@2026` | HR _ADMIN | SR EXECUTIVE | `employee` | Head Office |
| 172 | `1102` | **DEV ANILBHAI KOTHARI** | `devkothari98@gmail.com` | `Employee@2026` | MANAGEMENT | EA | `employee` | Head Office |
| 173 | `1103` | **Virat Parmar** | `1103@cmk.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Jaipur |
| 174 | `2018` | **Rakesh Das** | `rakesh.das1402@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 175 | `2019` | **Dharmveer Kumar** | `2019@cmk.com` | `Employee@2026` | DISPATCH | HELPER | `employee` | Bangaluru |
| 176 | `2020` | **Vishwanath H** | `vishwanathh178@mail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Bangaluru |
| 177 | `2021` | **Ravishankar** | `ravishankar031999@gmail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Faridabad |
| 178 | `139` | **Bhasa Gauriben Khodabhai** | `139@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 179 | `143` | **Zarda Rakeshbhai Lakhmanbhai** | `143@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 180 | `128` | **Dipak Kumar** | `128@cmk.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 181 | `129` | **Meniya Sanjay Jerambhai** | `129@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 182 | `130` | **Chauhan Bijal Devabhai** | `130@cmk.com` | `Employee@2026` | QC_QA | HELPER | `employee` | Head Office |
| 183 | `2016` | **Devendra Divakar Chaudhari** | `deven70014011@gmail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Pune |
| 184 | `2017` | **Rakesh Kumar Nagar** | `2017@cmk.com` | `Employee@2026` | DISPATCH | HELPER | `employee` | Jaipur |
| 185 | `1058` | **Parmar Sahil Mehulbhai** | `parmarsahil8878@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 186 | `126` | **Munna** | `126@cmk.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 187 | `1059` | **Vishal Mansukhbhai Khuman** | `khumanvishal589@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 188 | `124` | **Amit Kumar** | `124@cmk.com` | `Employee@2026` | PRODUCTION | EXECUTIVE | `employee` | Head Office |
| 189 | `125` | **Sebu Kureshi** | `125@cmk.com` | `Employee@2026` | PRODUCTION | EXECUTIVE | `employee` | Head Office |
| 190 | `66` | **Makvana Rahul Shantilal** | `66@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 191 | `68` | **Vaghela Bhavinbhai Manjibhai** | `68@cmk.com` | `Employee@2026` | PRODUCTION | EXECUTIVE | `employee` | Head Office |
| 192 | `64` | **Jogel Jatin Mahendrabhai** | `64@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 193 | `119` | **Ajeet Kumar** | `119@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 194 | `2005` | **Amit Kumar Shaw** | `amitkrshaw1989@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 195 | `1041` | **Jaydev Dineshbhai Parmar** | `pjaydev1234@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 196 | `2008` | **Krishan Kumar Yogi** | `2008@cmk.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Jaipur |
| 197 | `1043` | **Tirth Dharmendrabhai Govani** | `tirthgovani123@gmail.com` | `Employee@2026` | SALES_MARKETING | SR EXECUTIVE TENDER | `employee` | Head Office |
| 198 | `55` | **Parmar Rajan Rahulbhai** | `55@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 199 | `4001` | **Harsh Raiyani** | `4001@cmk.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 200 | `7` | **Chovatiya Sarathkumar Chunilal** | `7@cmk.com` | `Employee@2026` | PURCHASE | EXECUTIVE | `employee` | Head Office |
| 201 | `56` | **Dipak Sureshbhai Boricha** | `dipakboricha302@gmail.com` | `Employee@2026` | QC_QA | EXECUTIVE | `employee` | Head Office |
| 202 | `58` | **Bhavesh Devabhai Chauhan** | `58@cmk.com` | `Employee@2026` | DISPATCH | HELPER | `employee` | Head Office |
| 203 | `2006` | **Rajesh Jivrajbhai Sojitra** | `rjssojitra1980@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 204 | `1040` | **Nachiket Kamleshbhai Desai** | `desainachiket83@gmail.com` | `Employee@2026` | SALES_MARKETING | Executive Export | `employee` | Head Office |
| 205 | `1113` | **Manoj Kumar** | `1113@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 206 | `36` | **Kundhiya Kathadbhai Jerambhai** | `36@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 207 | `52` | **Kaushik Kishorbhai Dhamand** | `52@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 208 | `27` | **Lalan Chaudhari** | `27@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 209 | `11` | **Kamlesh Mohanbhai Sarvaiya** | `11@cmk.com` | `Employee@2026` | DISPATCH | HELPER | `employee` | Head Office |
| 210 | `34` | **Paras Vinodbhai Khuman** | `34@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 211 | `1038` | **Hiren kamleshbhai Jadav** | `mr.hirenjadav08@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 212 | `80` | **Mohan Valji Parmar** | `mohanvparmar@gmail.com` | `Employee@2026` | IT | EXECUTIVE | `employee` | Head Office |
| 213 | `1001` | **Rahul Nanjibhai Maru** | `rahulmaru193@gmail.com` | `Employee@2026` | MANAGEMENT | CEO | `department_manager` | Head Office |
| 214 | `2003` | **Santanu Manna** | `2003@cmk.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 215 | `112` | **Chetanbhai Kothiya** | `112@cmk.com` | `Employee@2026` | MANAGEMENT | DIRECTOR | `department_manager` | Head Office |
| 216 | `28` | **Jay Bharatbhai Khuman** | `28@cmk.com` | `Employee@2026` | PRODUCTION | TECHNICIAN | `employee` | Head Office |
| 217 | `171` | **Sahil Kumar** | `171@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 218 | `29` | **Vijaybhai Vithalbhai Makwana** | `29@cmk.com` | `Employee@2026` | PRODUCTION | MACHINE OPERATOR | `employee` | Head Office |
| 219 | `1` | **Keyurkumar Bhikhalal Kandoliya** | `kandoliyakeyur10@gmail.com` | `Employee@2026` | HR _ADMIN | SR EXECUTIVE | `employee` | Head Office |
| 220 | `157` | **Parmar Mahendra Premjibhai** | `157@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 221 | `169` | **Ajay Kumar** | `169@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 222 | `1030` | **Joshi Hardik Sunilbhai** | `1030@cmk.com` | `Employee@2026` | SALES_MARKETING | SR EXECUTIVE TENDER | `employee` | Head Office |
| 223 | `164` | **MD Naushad Shekh** | `164@cmk.com` | `Employee@2026` | ACCOUNT | MANAGER | `department_manager` | Head Office |
| 224 | `6` | **Jadav Bhaveshbhai Deshabhai** | `6@cmk.com` | `Employee@2026` | PURCHASE | MANAGER | `department_manager` | Head Office |
| 225 | `30` | **Hari Om** | `30@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 226 | `25` | **Nikunj Sukhabhai Gamara** | `25@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 227 | `10` | **jadeja Bhagirath sinh Dasharathsinh** | `10@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 228 | `3001` | **Mohit Gondaliya** | `3001@cmk.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 229 | `1037` | **Pruthvirajsinh Sahadevsinh Jadeja** | `pruthvirajjadeja3879@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 230 | `51` | **Shatrudhan Bin** | `51@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 231 | `3003` | **Rihit Khuman** | `3003@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 232 | `32` | **Hiren Raghubhai Dabhi** | `32@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 233 | `23` | **Chandpa Ratilal Kanjibhai** | `23@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 234 | `183` | **Kumar Mahto** | `183@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 235 | `132` | **Priyanka Kumari** | `132@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 236 | `133` | **Binda Devi** | `133@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 237 | `1048` | **Raval Hasti Babubhai** | `hastibabu26@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 238 | `101` | **Juhi Kumari** | `101@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 239 | `102` | **Rita Devi** | `102@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 240 | `3005` | **Karan Kumar** | `3005@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 241 | `26` | **Shaulesh Kumar** | `26@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 242 | `1036` | **Mehul Mansukhbhai Murasiya** | `mehul16prajapati@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 243 | `20` | **Dudharejiya Sahil Chaganbhai** | `20@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 244 | `48` | **Gamara Shobhanaben Rajeshbhai** | `48@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 245 | `43` | **krupali Alpeshbhai Metariya** | `43@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 246 | `1032` | **Patoriya Hemali Khodabhai** | `1032@cmk.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 247 | `85` | **Chauhan Tejal Ramjibhai** | `85@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 248 | `1056` | **Meghana yogeshbhai joshi** | `1056@cmk.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 249 | `78` | **Dhara Hareshbhai Rathod** | `dharar15@gmail.com` | `Employee@2026` | HR _ADMIN | EA | `employee` | Head Office |
| 250 | `79` | **Shobhna ben Sakariya** | `79@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 251 | `81` | **Vishva Navalshankar Trivedi** | `vishvatrivedi2211@gmail.com` | `Employee@2026` | ACCOUNT | EXECUTIVE | `employee` | Head Office |
| 252 | `1060` | **Patadiya Mital Rameshbhai** | `mitalpatadiya08@gmail.com` | `Employee@2026` | SALES_MARKETING | SALES COORDINAOR | `employee` | Head Office |
| 253 | `142` | **Chavda Narmadaben Manishbhai** | `142@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 254 | `1421` | **Khushi Jayprakash Soni** | `kjsoni2214@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 255 | `72` | **Shukla Janvi Krushnakant** | `72@cmk.com` | `Employee@2026` | PURCHASE | EXECUTIVE | `employee` | Head Office |
| 256 | `1049` | **Divya Bipinbhai Rajani** | `diviyaraghuvanshi@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 257 | `95` | **Manishaben Ratadiya** | `95@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 258 | `60` | **Narvani Nandani** | `60@cmk.com` | `Employee@2026` | ACCOUNT | EXECUTIVE | `employee` | Head Office |
| 259 | `61` | **Ratadiya Hiral Rajehbhai** | `61@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 260 | `65` | **Ratadiya Kiran Ramjibhai** | `65@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 261 | `63` | **Sarvaiya Sonal Gordhanbhai** | `63@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 262 | `67` | **Sonalben Baljibhai Ratadiya** | `67@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 263 | `135` | **Parmar Priti Mohanbhai** | `pritiparmar525@gmail.com` | `Employee@2026` | ACCOUNT | EXECUTIVE | `employee` | Head Office |
| 264 | `1112` | **Shivangi Lunagariya** | `1112@cmk.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 265 | `2000` | **Ratadiya Riddhi Oghadbhai** | `2000@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 266 | `62` | **Sarvaiya Rupal Gordhanbhai** | `62@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 267 | `53` | **Sarvaiya Ilaben Gordhanbhai** | `53@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 268 | `54` | **Ratadiya Pooja Rajeshbhai** | `54@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 269 | `2201` | **Vadher kairavi Bipinbhai** | `2201@cmk.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 270 | `45` | **Maniben Dineshbhai Parmar** | `45@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 271 | `1021` | **Tank Pragatiben Kishorbhai** | `tankpragati578@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 272 | `39` | **Varsha Jayantibhai Dafda** | `39@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 273 | `177` | **Fulwanti** | `177@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 274 | `50` | **Asturna Devi** | `50@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 275 | `159` | **Chavda Aarti Satyam** | `159@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 276 | `42` | **gamara Gopi Rajeshbhai** | `42@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 277 | `1018` | **Modhavadiya Tejal Chhaganbhai** | `1018@cmk.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 278 | `1034` | **Sindhav Bhavyataben Arvindbhai** | `1034@cmk.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 279 | `1012` | **Radhika Manishbhai Veghadia** | `1012@cmk.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 280 | `1023` | **Avina Rupesh Shingala** | `avinapethani123@gmail.com` | `Employee@2026` | HR _ADMIN | SR EXECUTIVE | `employee` | Head Office |
| 281 | `44` | **Aasa Dhanjibhai Sakariya** | `44@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 282 | `13` | **Joshi Devyani Bhaveshbhai** | `13@cmk.com` | `Employee@2026` | ACCOUNT | EXECUTIVE | `employee` | Head Office |
| 283 | `5` | **Janvi rupeshbhai Rathod** | `rathodjanvi435@gmail.com` | `Employee@2026` | PRODUCTION | ERP EXECUTIVE | `employee` | Head Office |
| 284 | `1033` | **Aarti Dineshbhai Parmar** | `parmaraarti09@gmail.com` | `Employee@2026` | SALES_MARKETING | SALES COORDINAOR | `employee` | Head Office |
| 285 | `1407` | **Ashturna Devi** | `1407@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 286 | `1422` | **Bhavyata Pravinkumar Ribadiya** | `bhavyataribadiya23@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 287 | `1406` | **Kishan Solanki** | `1406@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 288 | `1054` | **Ankur Nareshbhai Fichadiya** | `ankurfichadiya@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 289 | `1055` | **Dhiren Bharatbhai Nathvani** | `1055@cmk.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
---

## 4. Key Login Notes & Guidelines

1. **Universal Password:** All regular employees sign in with `Employee@2026`.
2. **Email or Code Login:** Both full email (e.g. `1007@cmk.com` or `ridhagohil14@gmail.com`) and raw employee code (e.g. `1007`) are accepted in the login form.
3. **New Corporate Email Format:** Any employee without a personal email has been provisioned with `<empcode>@cmk.com`.
4. **Role Scoping Active:**
   - **HR / Super Admin:** Views all 289 personnel, company-wide payroll, and enterprise approvals.
   - **Department Managers:** Views direct reports under their management, squad attendance, and squad leaves.
   - **Employees (ESS):** Views their colleagues in their department, personal attendance logs, and payslips.
