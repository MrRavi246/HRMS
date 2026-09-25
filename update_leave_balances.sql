-- ============================================================================
-- CMK HRMS: Leave Balances Production Update Script
-- Source: emp data/LeaveBalanceReg_AllEmp.xlsx (109 Employees)
-- Generated At: 2026-09-24T19:39:12.624Z
-- Target Table: leave_balances
-- ============================================================================

SET NAMES utf8mb4;
SET @OLD_FOREIGN_KEY_CHECKS = @@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS = 0;
SET @OLD_SQL_MODE = @@SQL_MODE, SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";

-- 1. Table Structure Verification
CREATE TABLE IF NOT EXISTS `leave_balances` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `type` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `allocated` double NOT NULL DEFAULT "0",
  `used` double NOT NULL DEFAULT "0",
  `pending` double NOT NULL DEFAULT "0",
  `remaining` double NOT NULL DEFAULT "0",
  `year` int NOT NULL DEFAULT "2026",
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  `monthlyAccrual` double NOT NULL DEFAULT "1.5",
  PRIMARY KEY (`id`),
  UNIQUE KEY `leave_balances_employeeId_type_year_key` (`employeeId`,`type`,`year`),
  KEY `leave_balances_companyId_idx` (`companyId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Upsert All 109 Employee Leave Balances from Leave Register
INSERT INTO `leave_balances` (
  `id`, `companyId`, `employeeId`, `type`, `name`, `allocated`, `used`, `pending`, `remaining`, `monthlyAccrual`, `year`, `createdAt`, `updatedAt`
) VALUES
  -- #1: Ronak Rajeshbhai Chavda (Code: 12)
  ('leave-cmk-12', 'comp-cmk-01', 'emp-cmk-12', 'PL', 'Privilege Leave (Earned Leave)', 9, 7, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
  -- #2: Babariya Vipul Babubhai (Code: 14)
  ('leave-cmk-14', 'comp-cmk-01', 'emp-cmk-14', 'PL', 'Privilege Leave (Earned Leave)', 9, 5.5, 0, 3.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #3: Malani Hezal Hiteshbhai (Code: 1003)
  ('leave-cmk-1003', 'comp-cmk-01', 'emp-cmk-1003', 'PL', 'Privilege Leave (Earned Leave)', 9, 8.5, 0, 0.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #4: Sarvaiya Jyotshnaben Manjibhai (Code: 37)
  ('leave-cmk-37', 'comp-cmk-01', 'emp-cmk-37', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #5: Deshani Nikunj Ashokbhai (Code: 8)
  ('leave-cmk-8', 'comp-cmk-01', 'emp-cmk-8', 'PL', 'Privilege Leave (Earned Leave)', 9, 8, 0, 1, 1.5, 2026, NOW(3), NOW(3)),
  -- #6: Mahesh Dhirubhai Shiyal (Code: 9)
  ('leave-cmk-9', 'comp-cmk-01', 'emp-cmk-9', 'PL', 'Privilege Leave (Earned Leave)', 9, 7, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
  -- #7: Adesara Hiteshbhai Dineshbhai (Code: 2004)
  ('leave-cmk-2004', 'comp-cmk-01', 'emp-cmk-2004', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
  -- #8: Gajera Manali Pravinbhai (Code: 1016)
  ('leave-cmk-1016', 'comp-cmk-01', 'emp-cmk-1016', 'PL', 'Privilege Leave (Earned Leave)', 9, 9, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #9: Niraj Yadav (Code: 2002)
  ('leave-cmk-2002', 'comp-cmk-01', 'emp-cmk-2002', 'PL', 'Privilege Leave (Earned Leave)', 9, 4, 0, 5, 1.5, 2026, NOW(3), NOW(3)),
  -- #10: Malaviya Nitinkumar Vishnubhai (Code: 2)
  ('leave-cmk-2', 'comp-cmk-01', 'emp-cmk-2', 'PL', 'Privilege Leave (Earned Leave)', 9, 6.5, 0, 2.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #11: Surani Chetnaben Pankajbhai (Code: 38)
  ('leave-cmk-38', 'comp-cmk-01', 'emp-cmk-38', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #12: Chavda Dhanjibhai Manjibhai (Code: 22)
  ('leave-cmk-22', 'comp-cmk-01', 'emp-cmk-22', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #13: Gadhetharia Urvishaben Ramnikbhai (Code: 1024)
  ('leave-cmk-1024', 'comp-cmk-01', 'emp-cmk-1024', 'PL', 'Privilege Leave (Earned Leave)', 9, 7.5, 0, 1.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #14: Jayeshkumar Premajibhai Chaudhari (Code: 16)
  ('leave-cmk-16', 'comp-cmk-01', 'emp-cmk-16', 'PL', 'Privilege Leave (Earned Leave)', 9, 9, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #15: Kadvani Sureshbhai Khodabhai (Code: 17)
  ('leave-cmk-17', 'comp-cmk-01', 'emp-cmk-17', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
  -- #16: Daxini Charmi Bharatbhai (Code: 1002)
  ('leave-cmk-1002', 'comp-cmk-01', 'emp-cmk-1002', 'PL', 'Privilege Leave (Earned Leave)', 9, 6, 0, 3, 1.5, 2026, NOW(3), NOW(3)),
  -- #17: Chovatiya Vipulbhai Gordhanbhai (Code: 3)
  ('leave-cmk-3', 'comp-cmk-01', 'emp-cmk-3', 'PL', 'Privilege Leave (Earned Leave)', 9, 3, 0, 6, 1.5, 2026, NOW(3), NOW(3)),
  -- #18: Jentibhai Ukabhai Dafda (Code: 21)
  ('leave-cmk-21', 'comp-cmk-01', 'emp-cmk-21', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #19: Bhakti Prafulbhai Tank (Code: 1004)
  ('leave-cmk-1004', 'comp-cmk-01', 'emp-cmk-1004', 'PL', 'Privilege Leave (Earned Leave)', 9, 6.5, 0, 2.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #20: Sagathiya rekhaben chhaganbhai (Code: 41)
  ('leave-cmk-41', 'comp-cmk-01', 'emp-cmk-41', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #21: Khuman Bhargav mansukhbhai (Code: 15)
  ('leave-cmk-15', 'comp-cmk-01', 'emp-cmk-15', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #22: Pipalava Achyut Jivrajbhai (Code: 4)
  ('leave-cmk-4', 'comp-cmk-01', 'emp-cmk-4', 'PL', 'Privilege Leave (Earned Leave)', 9, 7, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
  -- #23: Bharadiya Pujaben Dineshbhai (Code: 47)
  ('leave-cmk-47', 'comp-cmk-01', 'emp-cmk-47', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #24: Bharadiya Anuben Keshubhai (Code: 46)
  ('leave-cmk-46', 'comp-cmk-01', 'emp-cmk-46', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #25: Ratadiya Bhanuben Shaileshbhai (Code: 40)
  ('leave-cmk-40', 'comp-cmk-01', 'emp-cmk-40', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #26: Surani Pankajbhai Baghjibhai (Code: 19)
  ('leave-cmk-19', 'comp-cmk-01', 'emp-cmk-19', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #27: Maru Rahul Nanjibhai (Code: 1001)
  ('leave-cmk-1001', 'comp-cmk-01', 'emp-cmk-1001', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
  -- #28: Chetanbhai Kothiya (Code: 112)
  ('leave-cmk-112', 'comp-cmk-01', 'emp-cmk-112', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
  -- #29: Ghanshyambhai Chovatiya (Code: 111)
  ('leave-cmk-111', 'comp-cmk-01', 'emp-cmk-111', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
  -- #30: Kadvani Sureshbhai AKA harshad (Code: 18)
  ('leave-cmk-18', 'comp-cmk-01', 'emp-cmk-18', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
  -- #31: Aasutosh Barve (Code: 2001)
  ('leave-cmk-2001', 'comp-cmk-01', 'emp-cmk-2001', 'PL', 'Privilege Leave (Earned Leave)', 9, 8, 0, 1, 1.5, 2026, NOW(3), NOW(3)),
  -- #32: Tulshi Mahto (Code: 31)
  ('leave-cmk-31', 'comp-cmk-01', 'emp-cmk-31', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #33: Trivedi Minaben Kalpeshbhai (Code: 49)
  ('leave-cmk-49', 'comp-cmk-01', 'emp-cmk-49', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #34: Sarvaiya Lakhabhai manjibhai (Code: 33)
  ('leave-cmk-33', 'comp-cmk-01', 'emp-cmk-33', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #35: Sarvaiya Rameshbhai Tapubhai (Code: 35)
  ('leave-cmk-35', 'comp-cmk-01', 'emp-cmk-35', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #36: Zarda Jitendrabhai Lakhmanbhai (Code: 57)
  ('leave-cmk-57', 'comp-cmk-01', 'emp-cmk-57', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #37: Chaudhary Amit Teluram (Code: 2007)
  ('leave-cmk-2007', 'comp-cmk-01', 'emp-cmk-2007', 'PL', 'Privilege Leave (Earned Leave)', 9, 9, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #38: Surani Santosh laljibhai (Code: 70)
  ('leave-cmk-70', 'comp-cmk-01', 'emp-cmk-70', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #39: Rathod Aavesh Sazidbhai (Code: 71)
  ('leave-cmk-71', 'comp-cmk-01', 'emp-cmk-71', 'PL', 'Privilege Leave (Earned Leave)', 9, 5.5, 0, 3.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #40: Jekhaliya Milan Dineshbhai (Code: 1044)
  ('leave-cmk-1044', 'comp-cmk-01', 'emp-cmk-1044', 'PL', 'Privilege Leave (Earned Leave)', 9, 6.5, 0, 2.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #41: Bharadiya Dinesh Nanji bhai (Code: 75)
  ('leave-cmk-75', 'comp-cmk-01', 'emp-cmk-75', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #42: Bharadiya Keshubhai Nanjibhai (Code: 74)
  ('leave-cmk-74', 'comp-cmk-01', 'emp-cmk-74', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #43: Surani Ritaben Vipul bhai (Code: 76)
  ('leave-cmk-76', 'comp-cmk-01', 'emp-cmk-76', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #44: Dipendra Singh Jadon (Code: 2009)
  ('leave-cmk-2009', 'comp-cmk-01', 'emp-cmk-2009', 'PL', 'Privilege Leave (Earned Leave)', 9, 4, 0, 5, 1.5, 2026, NOW(3), NOW(3)),
  -- #45: Riddhi Yogesh Puranik (Code: 1045)
  ('leave-cmk-1045', 'comp-cmk-01', 'emp-cmk-1045', 'PL', 'Privilege Leave (Earned Leave)', 9, 4, 0, 5, 1.5, 2026, NOW(3), NOW(3)),
  -- #46: Maheta Yash Bharatbhai (Code: 2010)
  ('leave-cmk-2010', 'comp-cmk-01', 'emp-cmk-2010', 'PL', 'Privilege Leave (Earned Leave)', 9, 5.5, 0, 3.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #47: Kalasariya Tejas Dulabhai (Code: 1046)
  ('leave-cmk-1046', 'comp-cmk-01', 'emp-cmk-1046', 'PL', 'Privilege Leave (Earned Leave)', 9, 8.5, 0, 0.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #48: Haresh Viradiya (Code: 86)
  ('leave-cmk-86', 'comp-cmk-01', 'emp-cmk-86', 'PL', 'Privilege Leave (Earned Leave)', 9, 8, 0, 1, 1.5, 2026, NOW(3), NOW(3)),
  -- #49: Jadav Vipul (Code: 94)
  ('leave-cmk-94', 'comp-cmk-01', 'emp-cmk-94', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #50: Rathod Bhanuben Maljibhai (Code: 100)
  ('leave-cmk-100', 'comp-cmk-01', 'emp-cmk-100', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #51: Sonalben Rahulbhai Maru (Code: 1101)
  ('leave-cmk-1101', 'comp-cmk-01', 'emp-cmk-1101', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
  -- #52: Makwana Shobhana ben Jayesh bhai (Code: 117)
  ('leave-cmk-117', 'comp-cmk-01', 'emp-cmk-117', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #53: Hitesh Suresh Bandale (Code: 2012)
  ('leave-cmk-2012', 'comp-cmk-01', 'emp-cmk-2012', 'PL', 'Privilege Leave (Earned Leave)', 9, 7, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
  -- #54: Jadav Mahesh Jentilal (Code: 120)
  ('leave-cmk-120', 'comp-cmk-01', 'emp-cmk-120', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #55: Atendra SIngh Jadon (Code: 2013)
  ('leave-cmk-2013', 'comp-cmk-01', 'emp-cmk-2013', 'PL', 'Privilege Leave (Earned Leave)', 9, 3, 0, 6, 1.5, 2026, NOW(3), NOW(3)),
  -- #56: G shrinath (Code: 2015)
  ('leave-cmk-2015', 'comp-cmk-01', 'emp-cmk-2015', 'PL', 'Privilege Leave (Earned Leave)', 9, 4.5, 0, 4.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #57: Surani Chhaganbhai Damjibhai (Code: 134)
  ('leave-cmk-134', 'comp-cmk-01', 'emp-cmk-134', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #58: Kathiriya Bhavin Mansukhbhai (Code: 136)
  ('leave-cmk-136', 'comp-cmk-01', 'emp-cmk-136', 'PL', 'Privilege Leave (Earned Leave)', 9, 7.5, 0, 1.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #59: Bareya Jayantibhai Chanabhai (Code: 138)
  ('leave-cmk-138', 'comp-cmk-01', 'emp-cmk-138', 'PL', 'Privilege Leave (Earned Leave)', 7.5, 0, 0, 7.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #60: Lallan (Code: 1405)
  ('leave-cmk-1405', 'comp-cmk-01', 'emp-cmk-1405', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #61: Sahil Dudhraijya (Code: 1404)
  ('leave-cmk-1404', 'comp-cmk-01', 'emp-cmk-1404', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #62: Jignaben Dudhraijya (Code: 1403)
  ('leave-cmk-1403', 'comp-cmk-01', 'emp-cmk-1403', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #63: Raghubir Chaudhary (Code: 1402)
  ('leave-cmk-1402', 'comp-cmk-01', 'emp-cmk-1402', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #64: Hariom (Code: 1401)
  ('leave-cmk-1401', 'comp-cmk-01', 'emp-cmk-1401', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #65: Anand Kumar (Code: 1412)
  ('leave-cmk-1412', 'comp-cmk-01', 'emp-cmk-1412', 'PL', 'Privilege Leave (Earned Leave)', 7.5, 4.5, 0, 3, 1.5, 2026, NOW(3), NOW(3)),
  -- #66: Yashrajsinh Zala (Code: 1414)
  ('leave-cmk-1414', 'comp-cmk-01', 'emp-cmk-1414', 'PL', 'Privilege Leave (Earned Leave)', 7.5, 6, 0, 1.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #67: Sanjay Surani (Code: 1416)
  ('leave-cmk-1416', 'comp-cmk-01', 'emp-cmk-1416', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #68: Meet Gohel (Code: 1420)
  ('leave-cmk-1420', 'comp-cmk-01', 'emp-cmk-1420', 'PL', 'Privilege Leave (Earned Leave)', 6, 4, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
  -- #69: Jay Dhamecha (Code: 1423)
  ('leave-cmk-1423', 'comp-cmk-01', 'emp-cmk-1423', 'PL', 'Privilege Leave (Earned Leave)', 6, 5.5, 0, 0.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #70: Saurabh Keshari (Code: 1424)
  ('leave-cmk-1424', 'comp-cmk-01', 'emp-cmk-1424', 'PL', 'Privilege Leave (Earned Leave)', 4.5, 1, 0, 3.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #71: Kiran H (Code: 10006)
  ('leave-cmk-10006', 'comp-cmk-01', 'emp-cmk-10006', 'PL', 'Privilege Leave (Earned Leave)', 4.5, 1, 0, 3.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #72: Dheeraj Kashyap (Code: 10003)
  ('leave-cmk-10003', 'comp-cmk-01', 'emp-cmk-10003', 'PL', 'Privilege Leave (Earned Leave)', 4.5, 4, 0, 0.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #73: Aakash Sabhavath (Code: 10004)
  ('leave-cmk-10004', 'comp-cmk-01', 'emp-cmk-10004', 'PL', 'Privilege Leave (Earned Leave)', 4.5, 3.5, 0, 1, 1.5, 2026, NOW(3), NOW(3)),
  -- #74: Shankit Kumar (Code: 2026)
  ('leave-cmk-2026', 'comp-cmk-01', 'emp-cmk-2026', 'PL', 'Privilege Leave (Earned Leave)', 7.5, 7, 0, 0.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #75: Surbhi Gondaliya (Code: 10007)
  ('leave-cmk-10007', 'comp-cmk-01', 'emp-cmk-10007', 'PL', 'Privilege Leave (Earned Leave)', 3, 2, 0, 1, 1.5, 2026, NOW(3), NOW(3)),
  -- #76: vikas surani (Code: 1514)
  ('leave-cmk-1514', 'comp-cmk-01', 'emp-cmk-1514', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #77: munna kumar (Code: 1515)
  ('leave-cmk-1515', 'comp-cmk-01', 'emp-cmk-1515', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #78: Ramanand (Code: 1517)
  ('leave-cmk-1517', 'comp-cmk-01', 'emp-cmk-1517', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #79: Nilesh Vadhvana (Code: 10009)
  ('leave-cmk-10009', 'comp-cmk-01', 'emp-cmk-10009', 'PL', 'Privilege Leave (Earned Leave)', 3, 1, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
  -- #80: Raj Meravda (Code: 10008)
  ('leave-cmk-10008', 'comp-cmk-01', 'emp-cmk-10008', 'PL', 'Privilege Leave (Earned Leave)', 3, 1, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
  -- #81: Bijal Chauhan (Code: 10010)
  ('leave-cmk-10010', 'comp-cmk-01', 'emp-cmk-10010', 'PL', 'Privilege Leave (Earned Leave)', 1.5, 1, 0, 0.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #82: Meet Vank (Code: 10011)
  ('leave-cmk-10011', 'comp-cmk-01', 'emp-cmk-10011', 'PL', 'Privilege Leave (Earned Leave)', 1.5, 0.5, 0, 1, 1.5, 2026, NOW(3), NOW(3)),
  -- #83: Vasu Parsaniya (Code: 10013)
  ('leave-cmk-10013', 'comp-cmk-01', 'emp-cmk-10013', 'PL', 'Privilege Leave (Earned Leave)', 1.5, 1.5, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #84: Bhautik Gondaliya (Code: 10014)
  ('leave-cmk-10014', 'comp-cmk-01', 'emp-cmk-10014', 'PL', 'Privilege Leave (Earned Leave)', 1.5, 0, 0, 1.5, 1.5, 2026, NOW(3), NOW(3)),
  -- #85: Nikunj Gamara (Code: 145)
  ('leave-cmk-145', 'comp-cmk-01', 'emp-cmk-145', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #86: Jainish Khandhar (Code: 10016)
  ('leave-cmk-10016', 'comp-cmk-01', 'emp-cmk-10016', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #87: Dharam Maheta (Code: 10017)
  ('leave-cmk-10017', 'comp-cmk-01', 'emp-cmk-10017', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #88: Devesh Shingala (Code: 10018)
  ('leave-cmk-10018', 'comp-cmk-01', 'emp-cmk-10018', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #89: Shankar Gaikwad (Code: 10020)
  ('leave-cmk-10020', 'comp-cmk-01', 'emp-cmk-10020', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #90: Mansi Makadiya (Code: 10021)
  ('leave-cmk-10021', 'comp-cmk-01', 'emp-cmk-10021', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #91: Vijay Makwana (Code: 1417)
  ('leave-cmk-1417', 'comp-cmk-01', 'emp-cmk-1417', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #92: Mahabir Chaudhari (Code: 1418)
  ('leave-cmk-1418', 'comp-cmk-01', 'emp-cmk-1418', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #93: Bablu Kumar (Code: 1419)
  ('leave-cmk-1419', 'comp-cmk-01', 'emp-cmk-1419', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #94: Lalmohar Bin (Code: 1425)
  ('leave-cmk-1425', 'comp-cmk-01', 'emp-cmk-1425', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #95: Prakash Solanki (Code: 1428)
  ('leave-cmk-1428', 'comp-cmk-01', 'emp-cmk-1428', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #96: Sureshbhai Sarvaiya (Code: 1429)
  ('leave-cmk-1429', 'comp-cmk-01', 'emp-cmk-1429', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #97: Banti Kumar (Code: 1426)
  ('leave-cmk-1426', 'comp-cmk-01', 'emp-cmk-1426', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #98: Jatin Dharajiya (Code: 1427)
  ('leave-cmk-1427', 'comp-cmk-01', 'emp-cmk-1427', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #99: Yogesh Sangani (Code: 10022)
  ('leave-cmk-10022', 'comp-cmk-01', 'emp-cmk-10022', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #100: Janki Joshi (Code: 10023)
  ('leave-cmk-10023', 'comp-cmk-01', 'emp-cmk-10023', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #101: Varun Dave (Code: 10024)
  ('leave-cmk-10024', 'comp-cmk-01', 'emp-cmk-10024', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #102: Karan Kateliya (Code: 10025)
  ('leave-cmk-10025', 'comp-cmk-01', 'emp-cmk-10025', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #103: Jagadish Bhaliya (Code: 10026)
  ('leave-cmk-10026', 'comp-cmk-01', 'emp-cmk-10026', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #104: Tara Rathod (Code: 1430)
  ('leave-cmk-1430', 'comp-cmk-01', 'emp-cmk-1430', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #105: Kyamuddin Ansari (Code: 1432)
  ('leave-cmk-1432', 'comp-cmk-01', 'emp-cmk-1432', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #106: Laxmiben Rathod (Code: 1431)
  ('leave-cmk-1431', 'comp-cmk-01', 'emp-cmk-1431', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #107: Brajesh Chioudhary (Code: 1433)
  ('leave-cmk-1433', 'comp-cmk-01', 'emp-cmk-1433', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #108: Sawan Kamdar (Code: 10027)
  ('leave-cmk-10027', 'comp-cmk-01', 'emp-cmk-10027', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
  -- #109: Pritam Sharma (Code: 10028)
  ('leave-cmk-10028', 'comp-cmk-01', 'emp-cmk-10028', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE
  `allocated` = VALUES(`allocated`),
  `used` = VALUES(`used`),
  `remaining` = VALUES(`remaining`),
  `monthlyAccrual` = VALUES(`monthlyAccrual`),
  `updatedAt` = NOW(3);

-- 3. Ensure DIR-111 (Admin Master) Is Also Synchronized
INSERT INTO `leave_balances` (
  `id`, `companyId`, `employeeId`, `type`, `name`, `allocated`, `used`, `pending`, `remaining`, `monthlyAccrual`, `year`, `createdAt`, `updatedAt`
) VALUES (
  "leave-admin-master-PL-2026", "comp-cmk-01", "emp-admin-master", "PL", "Privilege Leave (Earned Leave)", 9.0, 0.0, 0, 9.0, 1.5, 2026, NOW(3), NOW(3)
)
ON DUPLICATE KEY UPDATE
  `allocated` = VALUES(`allocated`),
  `used` = VALUES(`used`),
  `remaining` = VALUES(`remaining`),
  `monthlyAccrual` = VALUES(`monthlyAccrual`),
  `updatedAt` = NOW(3);

SET FOREIGN_KEY_CHECKS = @OLD_FOREIGN_KEY_CHECKS;
SET SQL_MODE = @OLD_SQL_MODE;
