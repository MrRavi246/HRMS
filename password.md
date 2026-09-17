# CMK HRMS - Enterprise User Credentials & Access Directory

This document contains the official differentiated login credentials for all **107 personnel** in the **CMK HRMS (Human Resource Management System)**.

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
| **HR Manager** | Riddhi Yogesh Puranik *(HR & Admin)* | `career@cmkindia.com` | `1045` | `HRManager@2026` *(or `Employee@2026`)* | `1045` | HR & Admin | Full 107 Employee Directory, Salary/PF Config, Stage 2 Leave Approvals, Recruitment & ATS |
| **Dept Manager** | Deshani Nikunj Ashokbhai *(Manager)* | `nikunjdesani24@gmail.com` | `8` | `DeptManager@2026` *(or `Employee@2026`)* | `8` | Purchase | Squad Roster, Stage 1 Leave Sign-offs, Attendance Oversight, Team Task Delegation |
| **Employee (ESS)** | Ronak Rajeshbhai Chavda *(Sr Executive)* | `chavadaronak51446@gmail.com` | `12` | `Employee@2026` | `12` | Account | Personal Portal (ESS), Colleagues Directory, Geofenced Punch-in, Payslip Downloads |

---

## 2. Department Managers Directory (Operations & Approvals)

Department managers can view their direct squad roster, oversee team attendance, and approve **Stage 1 Leave Requests** for their respective teams.

| Department | Manager Name | Login ID (Work Email) | Alt Code | Password | Employee Code | Direct Team Size |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Purchase** | Deshani Nikunj Ashokbhai | `nikunjdesani24@gmail.com` | `8` | `Employee@2026` *(or `DeptManager@2026`)* | `8` | 2 Members |
| **Dispatch** | Rathod Aavesh Sazidbhai | `aveshrathod575@gmail.com` | `71` | `Employee@2026` *(or `DeptManager@2026`)* | `71` | 9 Members |
| **QC / QA** | Jayeshkumar Premajibhai Chaudhari | `jpchaudhari2014@gmail.com` | `16` | `Employee@2026` *(or `DeptManager@2026`)* | `16` | 3 Members |
| **Production** | Malaviya Nitinkumar Vishnubhai | `nitinmalaviya3303@gmail.com` | `2` | `Employee@2026` *(or `DeptManager@2026`)* | `2` | 52 Members |
| **Production** | Pipalava Achyut Jivrajbhai | `ajpiplava@gmail.com` | `4` | `Employee@2026` *(or `DeptManager@2026`)* | `4` | 52 Members |
| **Store** | Babariya Vipul Babubhai | `vipool.babariya@gmail.com` | `14` | `Employee@2026` *(or `DeptManager@2026`)* | `14` | 2 Members |
| **NPD** | Haresh Viradiya | `hareshviradiya4@gmail.com` | `86` | `Employee@2026` *(or `DeptManager@2026`)* | `86` | 1 Member |
| **Sales & Marketing** | Daxini Charmi Bharatbhai | `daxinicharmi@gmail.com` | `2016` | `Employee@2026` *(or `DeptManager@2026`)* | `2016` | 25 Members |
| **Sales & Marketing** | Dheeraj Kashyap | `dhreerajcmkindia@gmail.com` | `10003` | `Employee@2026` *(or `DeptManager@2026`)* | `10003` | 25 Members |

---

## 3. Complete All-Employees Credentials Directory (107 Active Personnel)

Every employee listed below can sign in using **either their Login ID (Work Email) or Employee Code** with password: **`Employee@2026`**.

| # | Code | Full Name | Login ID (Work Email) | Password | Department | Designation | Role | Branch Plant |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| 1 | `DIR-111` | **Ghanshyambhai Chovatiya** | `admin@cmkindia.com` | `SuperAdmin@2026` | MANAGEMENT | Director & Super Administrator | `super_admin` | Head Office |
| 2 | `2` | **Malaviya Nitinkumar Vishnubhai** | `nitinmalaviya3303@gmail.com` | `Employee@2026` | PRODUCTION | OPERATION HEAD | `department_manager` | Head Office |
| 3 | `3` | **Chovatiya Vipulbhai Gordhanbhai** | `3@cmk.com` | `Employee@2026` | PRODUCTION | SUPERVISOR | `employee` | Head Office |
| 4 | `4` | **Pipalava Achyut Jivrajbhai** | `ajpiplava@gmail.com` | `Employee@2026` | PRODUCTION | MANAGER | `department_manager` | Head Office |
| 5 | `8` | **Deshani Nikunj Ashokbhai** | `nikunjdesani24@gmail.com` | `Employee@2026` | PURCHASE | MANAGER | `department_manager` | Head Office |
| 6 | `9` | **Mahesh Dhirubhai Shiyal** | `shiyalmahesh1992@gmail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Head Office |
| 7 | `12` | **Ronak Rajeshbhai Chavda** | `chavadaronak51446@gmail.com` | `Employee@2026` | ACCOUNT | SR EXECUTIVE | `employee` | Head Office |
| 8 | `14` | **Babariya Vipul Babubhai** | `vipool.babariya@gmail.com` | `Employee@2026` | STORE | MANAGER | `department_manager` | Head Office |
| 9 | `15` | **Khuman Bhargav mansukhbhai** | `bhargavkhuman97@gmail.com` | `Employee@2026` | STORE | HELPER | `employee` | Head Office |
| 10 | `16` | **Jayeshkumar Premajibhai Chaudhari** | `jpchaudhari2014@gmail.com` | `Employee@2026` | QC_QA | MANAGER | `department_manager` | Head Office |
| 11 | `17` | **Kadvani Sureshbhai Khodabhai** | `17@cmk.com` | `Employee@2026` | PRODUCTION | TECHNICIAN | `employee` | Head Office |
| 12 | `18` | **Kadvani Sureshbhai AKA harshad** | `18@cmk.com` | `Employee@2026` | PRODUCTION | TECHNICIAN | `employee` | Head Office |
| 13 | `19` | **Surani Pankajbhai Baghjibhai** | `19@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 14 | `21` | **Jentibhai Ukabhai Dafda** | `21@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 15 | `22` | **Chavda Dhanjibhai Manjibhai** | `22@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 16 | `31` | **Tulshi Mahto** | `31@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 17 | `33` | **Sarvaiya Lakhabhai manjibhai** | `33@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 18 | `35` | **Sarvaiya Rameshbhai Tapubhai** | `35@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 19 | `37` | **Sarvaiya Jyotshnaben Manjibhai** | `37@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 20 | `38` | **Surani Chetnaben Pankajbhai** | `38@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 21 | `40` | **Ratadiya Bhanuben Shaileshbhai** | `40@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 22 | `41` | **Sagathiya rekhaben chhaganbhai** | `41@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 23 | `46` | **Bharadiya Anuben Keshubhai** | `46@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 24 | `47` | **Bharadiya Pujaben Dineshbhai** | `47@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 25 | `49` | **Trivedi Minaben Kalpeshbhai** | `49@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 26 | `57` | **Zarda Jitendrabhai Lakhmanbhai** | `57@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 27 | `70` | **Surani Santosh laljibhai** | `70@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 28 | `71` | **Rathod Aavesh Sazidbhai** | `aveshrathod575@gmail.com` | `Employee@2026` | DISPATCH | MANAGER | `department_manager` | Head Office |
| 29 | `74` | **Bharadiya Keshubhai Nanjibhai** | `74@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 30 | `75` | **Bharadiya Dinesh Nanji bhai** | `75@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 31 | `76` | **Surani Ritaben Vipul bhai** | `76@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 32 | `86` | **Haresh Viradiya** | `hareshviradiya4@gmail.com` | `Employee@2026` | NPD | MANAGER | `department_manager` | Head Office |
| 33 | `94` | **Jadav Vipul** | `94@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 34 | `100` | **Rathod Bhanuben Maljibhai** | `100@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 35 | `111` | **Ghanshyambhai Chovatiya** | `111@cmk.com` | `SuperAdmin@2026` | MANAGEMENT | DIRECTOR | `super_admin` | Head Office |
| 36 | `117` | **Makwana Shobhana ben Jayesh bhai** | `117@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 37 | `120` | **Jadav Mahesh Jentilal** | `120@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 38 | `134` | **Surani Chhaganbhai Damjibhai** | `134@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 39 | `136` | **Kathiriya Bhavin Mansukhbhai** | `bhavinkathiriya6@gmail.com` | `Employee@2026` | QC_QA | EXECUTIVE | `employee` | Head Office |
| 40 | `138` | **Bareya Jayantibhai Chanabhai** | `138@cmk.com` | `Employee@2026` | PRODUCTION | TECHNICIAN | `employee` | Head Office |
| 41 | `145` | **Nikunj Gamara** | `145@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 42 | `1002` | **Daxini Charmi Bharatbhai** | `charmidaxini239@gmail.com` | `Employee@2026` | SALES_MARKETING | MANAGER | `department_manager` | Head Office |
| 43 | `1003` | **Malani Hezal Hiteshbhai** | `hezalmalani1812@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 44 | `1004` | **Bhakti Prafulbhai Tank** | `bhaktitank1@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 45 | `1016` | **Gajera Manali Pravinbhai** | `manali.gajera25@gmail.com` | `Employee@2026` | SALES_MARKETING | GRAPHIC DESIGN EXECUTIVE | `employee` | Head Office |
| 46 | `1024` | **Gadhetharia Urvishaben Ramnikbhai** | `urvipatel44443@gmail.com` | `Employee@2026` | MANAGEMENT | EA | `employee` | Head Office |
| 47 | `1044` | **Jekhaliya Milan Dineshbhai** | `milanthakor63838@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 48 | `1045` | **Riddhi Yogesh Puranik** | `career@cmkindia.com` | `HRManager@2026` | HR _ADMIN | EXECUTIVE | `hr_manager` | Head Office |
| 49 | `1046` | **Kalasariya Tejas Dulabhai** | `kalsariyatejas6982@gmail.com` | `Employee@2026` | SALES_MARKETING | SALES COORDINAOR | `employee` | Head Office |
| 50 | `1101` | **Sonalben Rahulbhai Maru** | `1101@cmk.com` | `HRManager@2026` | HR _ADMIN | SR EXECUTIVE | `hr_manager` | Head Office |
| 51 | `1401` | **Hariom** | `1401@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 52 | `1402` | **Raghubir Chaudhary** | `1402@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 53 | `1403` | **Jignaben Dudhraijya** | `1403@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 54 | `1404` | **Sahil Dudhraijya** | `1404@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 55 | `1405` | **Lallan** | `1405@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 56 | `1412` | **Anand Kumar** | `anandyadav02122@gmail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Pune |
| 57 | `1414` | **Yashrajsinh Zala** | `ynzala1029@gmail.com` | `Employee@2026` | ACCOUNT | EXECUTIVE | `employee` | Head Office |
| 58 | `1416` | **Sanjay Surani** | `1416@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 59 | `1417` | **Vijay Makwana** | `1417@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 60 | `1418` | **Mahabir Chaudhari** | `1418@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 61 | `1419` | **Bablu Kumar** | `1419@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 62 | `1420` | **Meet Gohel** | `gohelmeet475@gmail.com` | `Employee@2026` | SALES_MARKETING | SALES COORDINAOR | `employee` | Head Office |
| 63 | `1423` | **Jay Dhamecha** | `jaydhamechaj@gmail.com` | `Employee@2026` | SALES_MARKETING | Executive Export | `employee` | Head Office |
| 64 | `1424` | **Saurabh Keshari** | `saurabhcacz@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 65 | `1425` | **Lalmohar Bin** | `1425@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 66 | `1426` | **Banti Kumar** | `1426@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 67 | `1427` | **Jatin Dharajiya** | `1427@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 68 | `1428` | **Prakash Solanki** | `1428@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 69 | `1429` | **Sureshbhai Sarvaiya** | `1429@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 70 | `1430` | **Tara Rathod** | `1430@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 71 | `1431` | **Laxmiben Rathod** | `1431@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 72 | `1432` | **Kyamuddin Ansari** | `1432@cmk.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 73 | `1433` | **Brajesh Chioudhary** | `1433@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 74 | `1514` | **vikas surani** | `1514@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 75 | `1515` | **munna kumar** | `1515@cmk.com` | `Employee@2026` | PRODUCTION | WELDER | `employee` | Head Office |
| 76 | `1517` | **Ramanand** | `1517@cmk.com` | `Employee@2026` | PRODUCTION | HELPER | `employee` | Head Office |
| 77 | `2001` | **Aasutosh Barve** | `barveaashu@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Indore |
| 78 | `2002` | **Niraj Yadav** | `ny21734@gmail.com` | `Employee@2026` | DISPATCH | OFFICE EXECUTIVE | `employee` | Indore |
| 79 | `2004` | **Adesara Hiteshbhai Dineshbhai** | `hiteshadeshra435@gmail.com` | `Employee@2026` | PURCHASE | EXECUTIVE | `employee` | Head Office |
| 80 | `2007` | **Chaudhary Amit Teluram** | `amitchaudhary232636@gmail.com` | `Employee@2026` | SALES_MARKETING | Senior BDE | `employee` | Faridabad |
| 81 | `2009` | **Dipendra Singh Jadon** | `dipen.sinjadon@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Jaipur |
| 82 | `2010` | **Maheta Yash Bharatbhai** | `eacmkindia123@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 83 | `2012` | **Hitesh Suresh Bandale** | `bendalehitesh88@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Pune |
| 84 | `2013` | **Atendra SIngh Jadon** | `atendrajadon554@gmail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Jaipur |
| 85 | `2015` | **G shrinath** | `sribalaji3136@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Bangaluru |
| 86 | `2026` | **Shankit Kumar** | `2026@cmk.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Faridabad |
| 87 | `10003` | **Dheeraj Kashyap** | `dhreerajcmkindia@gmail.com` | `Employee@2026` | SALES_MARKETING | Assistant Manager | `department_manager` | Head Office |
| 88 | `10004` | **Aakash Sabhavath** | `aakash.sabhavath@cmkindia.com` | `Employee@2026` | SALES_MARKETING | Assistant Manager | `department_manager` | Head Office |
| 89 | `10006` | **Kiran H** | `kiranrocky41@gmail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Bangaluru |
| 90 | `10007` | **Surbhi Gondaliya** | `surbhigondaliya2410@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 91 | `10008` | **Raj Meravda** | `10008@cmk.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Head Office |
| 92 | `10009` | **Nilesh Vadhvana** | `vadhvananilesh78@gmail.com` | `Employee@2026` | DISPATCH | EXECUTIVE | `employee` | Head Office |
| 93 | `10010` | **Bijal Chauhan** | `bijalchohan310@gmail.com` | `Employee@2026` | QC_QA | TECHNICIAN | `employee` | Head Office |
| 94 | `10011` | **Meet Vank** | `meetvank50@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 95 | `10013` | **Vasu Parsaniya** | `vasuparsaniya22@gmail.com` | `Employee@2026` | SALES_MARKETING | Executive Export | `employee` | Head Office |
| 96 | `10014` | **Bhautik Gondaliya** | `gondaliyabhautik069@gmail.com` | `Employee@2026` | PRODUCTION | SUPERVISOR | `employee` | Head Office |
| 97 | `10016` | **Jainish Khandhar** | `jainishkhandhar01@gmail.com` | `Employee@2026` | IT | EXECUTIVE | `employee` | Head Office |
| 98 | `10017` | **Dharam Maheta** | `mehtadharam4@gmail.com` | `Employee@2026` | ACCOUNT | EXECUTIVE | `employee` | Head Office |
| 99 | `10018` | **Devesh Singala** | `deveshsingala123@gmail.com` | `Employee@2026` | MANAGEMENT | EA | `employee` | Head Office |
| 100 | `10019` | **Raviraj Mandaliya** | `ravirajpsoni@gmail.com` | `Employee@2026` | ACCOUNT | MANAGER | `department_manager` | Head Office |
| 101 | `10020` | **Shankar Gaikwad** | `yash3848@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Pune |
| 102 | `10021` | **Mansi Makadiya** | `mansimakadiya88@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 103 | `10022` | **Yogesh Sangani** | `10022@cmk.com` | `Employee@2026` | MANAGEMENT | Project Manager | `department_manager` | Head Office |
| 104 | `10023` | **Janki Joshi** | `meshiyajanki7@gmail.com` | `Employee@2026` | SALES_MARKETING | BDE | `employee` | Head Office |
| 105 | `10024` | **Varun Dave** | `varunhdave@gmail.com` | `Employee@2026` | SALES_MARKETING | BDM | `employee` | Head Office |
| 106 | `10025` | **Karan Kateliya** | `karankateliya53@gmail.com` | `Employee@2026` | SALES_MARKETING | Executive Export | `employee` | Head Office |
| 107 | `10026` | **Jagadish Bhaliya** | `itsmeakshay07@gmail.com` | `HRManager@2026` | HR _ADMIN | EXECUTIVE | `hr_manager` | Head Office |

---

## 4. Key Login Notes & Guidelines

1. **Universal Password:** All regular employees sign in with `Employee@2026`.
2. **Email or Code Login:** Both full email (e.g. `1514@cmk.com`) and raw employee code (e.g. `1514`) are accepted in the login form.
3. **New Corporate Email Format:** Any employee without a personal email has been provisioned with `<empcode>@cmk.com`.
4. **Role Scoping Active:**
   - **HR / Super Admin:** Views all 107 personnel, company-wide payroll, and enterprise approvals.
   - **Department Managers:** Views direct reports under their management, squad attendance, and squad leaves.
   - **Employees (ESS):** Views their colleagues in their department, personal attendance logs, and payslips.
