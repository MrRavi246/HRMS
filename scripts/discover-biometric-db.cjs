/**
 * ==============================================================================
 * CMK HRMS: Local Biometric SQL Server Express Discovery & Diagnostic Utility
 * ==============================================================================
 *
 * Run this diagnostic script on the Windows laptop hosting SQL Server Express
 * to discover the exact schema, columns, constraints, primary key, and sample
 * data of the biometric AttendanceLogs table.
 *
 * Requirements on Windows Laptop:
 * 1. Node.js (>= 18) installed.
 * 2. In a temporary folder or sync agent folder:
 *      npm install mssql dotenv
 * 3. Run:
 *      node discover-biometric-db.cjs
 *
 * Or configure via environment variables:
 *      set DB_SERVER=DESKTOP-0424DUH
 *      set DB_INSTANCE=SQLEXPRESS
 *      set DB_USER=sa
 *      set DB_PASSWORD=YourPassword
 *      set DB_NAME=YourDatabaseName (Leave empty to list all databases)
 *      set HRMS_API_URL=https://cmkhr.com/api/v1
 *      set SYNC_TOKEN=cmk_sync_...
 */

const mssql = require('mssql');
const https = require('https');
const http = require('http');
const url = require('url');

// Configuration from environment variables
const config = {
  server: process.env.DB_SERVER || 'DESKTOP-0424DUH',
  database: process.env.DB_NAME || '',
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || '',
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
  options: {
    instanceName: process.env.DB_INSTANCE || 'SQLEXPRESS',
    encrypt: process.env.DB_ENCRYPT === 'true', // false for local SQL Server Express
    trustServerCertificate: true, // required for local self-signed SQL Server certificate
    connectTimeout: 15000,
    requestTimeout: 30000,
  },
};

const hrmsUrl = process.env.HRMS_API_URL || 'https://cmkhr.com/api/v1';
const syncToken = process.env.SYNC_TOKEN || '';

async function runDiagnostic() {
  console.log('======================================================================');
  console.log('  CMK HRMS: BIOMETRIC SQL SERVER DISCOVERY & DIAGNOSTIC UTILITY');
  console.log('======================================================================\n');

  console.log('Target SQL Server Configuration:');
  console.log(`  - Server:        ${config.server}`);
  console.log(`  - Instance:      ${config.options.instanceName}`);
  console.log(`  - Database:      ${config.database || '(Will discover available databases)'}`);
  console.log(`  - User:          ${config.user}`);
  console.log(`  - Password:      ${config.password ? '********' : '(NOT SET - please set DB_PASSWORD)'}`);
  console.log(`  - Encrypt:       ${config.options.encrypt}`);
  console.log(`  - Trust Cert:    ${config.options.trustServerCertificate}\n`);

  if (!config.password) {
    console.error('⚠️  WARNING: DB_PASSWORD is not set. Run with DB_PASSWORD=your_password');
    console.log('Example on Windows CMD:');
    console.log('  set DB_PASSWORD=YourPassword');
    console.log('  node discover-biometric-db.cjs\n');
  }

  let pool;
  try {
    console.log('📡 Step 1: Connecting to SQL Server Express...');
    // If database is not specified, connect to master database first to discover databases
    const tempConfig = {
      ...config,
      database: config.database || 'master',
    };

    pool = await mssql.connect(tempConfig);
    console.log('✅ Connection to SQL Server Express established successfully!\n');

    // 1. Discover Databases
    if (!config.database || config.database === 'master') {
      console.log('🔍 Step 2: Listing all databases on this SQL Server instance...');
      const dbResult = await pool.request().query(`
        SELECT name, create_date, state_desc 
        FROM sys.databases 
        WHERE name NOT IN ('master', 'tempdb', 'model', 'msdb')
        ORDER BY name;
      `);

      console.log(`Found ${dbResult.recordset.length} user database(s):`);
      dbResult.recordset.forEach((r, idx) => {
        console.log(`  [${idx + 1}] ${r.name} (Created: ${r.create_date.toISOString().split('T')[0]}, Status: ${r.state_desc})`);
      });

      // Find databases containing AttendanceLogs
      console.log('\n🔍 Searching for database containing "AttendanceLogs" table...');
      let matchedDb = null;

      for (const row of dbResult.recordset) {
        try {
          const searchResult = await pool.request().query(`
            SELECT TABLE_NAME, TABLE_SCHEMA 
            FROM [${row.name}].INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_NAME LIKE '%Attendance%' OR TABLE_NAME LIKE '%Log%';
          `);

          if (searchResult.recordset.length > 0) {
            console.log(`  ⭐ Matched in database [${row.name}]:`);
            searchResult.recordset.forEach((t) => console.log(`     - ${t.TABLE_SCHEMA}.${t.TABLE_NAME}`));
            if (!matchedDb) matchedDb = row.name;
          }
        } catch (e) {
          // Skip inaccessible databases
        }
      }

      if (matchedDb) {
        console.log(`\n👉 Recommended target database: DB_NAME=${matchedDb}`);
        config.database = matchedDb;
        await pool.close();
        // Reconnect to the detected database
        pool = await mssql.connect({ ...config, database: matchedDb });
      } else {
        console.log('\n⚠️  Could not automatically identify the biometric database.');
        console.log('Please specify DB_NAME=<your_biometric_db_name> and re-run.');
        await pool.close();
        return;
      }
    }

    // 2. Discover Table Schema
    console.log(`\n📋 Step 3: Inspecting AttendanceLogs schema in database [${config.database}]...`);
    const tableCheck = await pool.request().query(`
      SELECT TABLE_SCHEMA, TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_NAME = 'AttendanceLogs' OR TABLE_NAME LIKE '%AttendanceLog%';
    `);

    if (tableCheck.recordset.length === 0) {
      console.log('⚠️  Table "AttendanceLogs" not found in current database. Listing all tables:');
      const allTables = await pool.request().query(`
        SELECT TABLE_SCHEMA, TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME;
      `);
      allTables.recordset.forEach((t) => console.log(`  - ${t.TABLE_SCHEMA}.${t.TABLE_NAME}`));
      await pool.close();
      return;
    }

    const targetTable = tableCheck.recordset[0].TABLE_NAME;
    const targetSchema = tableCheck.recordset[0].TABLE_SCHEMA;
    console.log(`✅ Located Target Table: [${targetSchema}].[${targetTable}]\n`);

    // 3. Discover Columns & Types
    console.log('📊 Column Specifications & Nullability:');
    const columnsResult = await pool.request().query(`
      SELECT 
        c.COLUMN_NAME, 
        c.DATA_TYPE, 
        c.CHARACTER_MAXIMUM_LENGTH, 
        c.IS_NULLABLE, 
        c.COLUMN_DEFAULT,
        COLUMNPROPERTY(OBJECT_ID(c.TABLE_SCHEMA + '.' + c.TABLE_NAME), c.COLUMN_NAME, 'IsIdentity') as IS_IDENTITY
      FROM INFORMATION_SCHEMA.COLUMNS c
      WHERE c.TABLE_NAME = '${targetTable}' AND c.TABLE_SCHEMA = '${targetSchema}'
      ORDER BY c.ORDINAL_POSITION;
    `);

    console.table(
      columnsResult.recordset.map((c) => ({
        Column: c.COLUMN_NAME,
        Type: c.CHARACTER_MAXIMUM_LENGTH ? `${c.DATA_TYPE}(${c.CHARACTER_MAXIMUM_LENGTH})` : c.DATA_TYPE,
        Nullable: c.IS_NULLABLE,
        Identity: c.IS_IDENTITY === 1 ? 'YES (Auto-Inc)' : 'NO',
        Default: c.COLUMN_DEFAULT || 'NONE',
      }))
    );

    // 4. Primary Key & Unique Constraints Discovery
    console.log('\n🔑 Primary Key & Unique Constraints:');
    const pkResult = await pool.request().query(`
      SELECT 
        tc.CONSTRAINT_TYPE, 
        tc.CONSTRAINT_NAME, 
        kcu.COLUMN_NAME,
        kcu.ORDINAL_POSITION
      FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
      JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu 
        ON tc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME 
        AND tc.TABLE_SCHEMA = kcu.TABLE_SCHEMA
      WHERE tc.TABLE_NAME = '${targetTable}' AND tc.TABLE_SCHEMA = '${targetSchema}'
      ORDER BY tc.CONSTRAINT_TYPE, kcu.ORDINAL_POSITION;
    `);

    if (pkResult.recordset.length > 0) {
      console.table(pkResult.recordset);
    } else {
      console.log('⚠️  NO PRIMARY KEY OR UNIQUE CONSTRAINT found on AttendanceLogs!');
      console.log('   The table does not enforce unique primary keys at the database level.');
    }

    // 5. Index Discovery
    console.log('\n📑 Indexes:');
    const indexResult = await pool.request().query(`
      SELECT 
        i.name as IndexName,
        i.is_unique as IsUnique,
        i.is_primary_key as IsPrimaryKey,
        c.name as ColumnName
      FROM sys.indexes i
      JOIN sys.index_columns ic ON i.object_id = ic.object_id AND i.index_id = ic.index_id
      JOIN sys.columns c ON ic.object_id = c.object_id AND ic.column_id = c.column_id
      WHERE i.object_id = OBJECT_ID('${targetSchema}.${targetTable}')
      ORDER BY i.name, ic.key_ordinal;
    `);

    if (indexResult.recordset.length > 0) {
      console.table(indexResult.recordset);
    } else {
      console.log('   No explicit indexes found.');
    }

    // 6. Record Count & Sample Data
    const countResult = await pool.request().query(`SELECT COUNT(*) as TotalRecords FROM [${targetSchema}].[${targetTable}];`);
    const totalCount = countResult.recordset[0].TotalRecords;
    console.log(`\n📈 Total Records in AttendanceLogs: ${totalCount.toLocaleString()}`);

    console.log('\n🔎 Sample 5 Most Recent Records:');
    // Try ordering by date or identity column
    const sampleQuery = `SELECT TOP 5 * FROM [${targetSchema}].[${targetTable}] ORDER BY 1 DESC;`;
    const sampleResult = await pool.request().query(sampleQuery);
    console.log(JSON.stringify(sampleResult.recordset, null, 2));

    // 7. Cursor Strategy Analysis
    console.log('\n======================================================================');
    console.log('  INCREMENTAL SYNCHRONIZATION CURSOR RECOMMENDATION');
    console.log('======================================================================');

    const identityCol = columnsResult.recordset.find((c) => c.IS_IDENTITY === 1);
    const pkCol = pkResult.recordset.find((c) => c.CONSTRAINT_TYPE === 'PRIMARY KEY');

    if (identityCol) {
      console.log(`✅ Optimal Cursor Strategy: Monotonic Identity Column [${identityCol.COLUMN_NAME}]`);
      console.log(`   Incremental Query: SELECT * FROM [${targetTable}] WHERE [${identityCol.COLUMN_NAME}] > @lastCursor ORDER BY [${identityCol.COLUMN_NAME}] ASC`);
    } else if (pkCol) {
      console.log(`✅ Optimal Cursor Strategy: Primary Key Column [${pkCol.COLUMN_NAME}]`);
      console.log(`   Incremental Query: SELECT * FROM [${targetTable}] WHERE [${pkCol.COLUMN_NAME}] > @lastCursor ORDER BY [${pkCol.COLUMN_NAME}] ASC`);
    } else {
      console.log('⚠️  No single Identity/PK column found.');
      console.log('✅ Fallback Cursor Strategy: Deterministic Timestamp + Source Hash');
      console.log('   Incremental Query: SELECT * FROM AttendanceLogs WHERE LogDateTime >= @lastLogDateTime ORDER BY LogDateTime ASC');
      console.log('   Deduplication Hash: sha256(EmployeeCode + "_" + LogDateTime + "_" + Direction + "_" + DeviceSerialNumber)');
    }

    await pool.close();
  } catch (err) {
    console.error('\n❌ SQL Server Connection / Diagnostic Error:', err.message);
  }

  // 8. Test HRMS API Outbound HTTPS Connectivity
  console.log('\n======================================================================');
  console.log('  TESTING OUTBOUND HTTPS CONNECTION TO CMK HRMS');
  console.log('======================================================================\n');
  console.log(`Testing endpoint: ${hrmsUrl}/integrations/heartbeat`);

  if (!syncToken) {
    console.log('ℹ️  SYNC_TOKEN is not set. To test HRMS authentication, set SYNC_TOKEN=cmk_sync_...');
    console.log('Testing public health endpoint instead: https://cmkhr.com/api/v1/health');
    testHttpEndpoint('https://cmkhr.com/api/v1/health', null);
  } else {
    testHttpEndpoint(`${hrmsUrl}/integrations/heartbeat`, syncToken);
  }
}

function testHttpEndpoint(targetUrl, token) {
  const parsed = url.parse(targetUrl);
  const client = parsed.protocol === 'https:' ? https : http;

  const payload = JSON.stringify({
    deviceId: process.env.DEVICE_ID || 'OFFICE-PC-01',
    agentVersion: '1.0.0-diagnostic',
    hostname: require('os').hostname(),
    osInfo: `${require('os').type()} ${require('os').release()}`,
    pendingRecords: 0,
  });

  const options = {
    hostname: parsed.hostname,
    port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
    path: parsed.path,
    method: token ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'X-Integration-Key': token } : {}),
      'Content-Length': token ? Buffer.byteLength(payload) : 0,
    },
    timeout: 10000,
  };

  const req = client.request(options, (res) => {
    let data = '';
    res.on('data', (chunk) => (data += chunk));
    res.on('end', () => {
      console.log(`HTTP Status: [${res.statusCode}] ${res.statusMessage}`);
      try {
        const json = JSON.parse(data);
        console.log('HRMS Response:', JSON.stringify(json, null, 2));
        if (res.statusCode === 200) {
          console.log('\n🎉 SUCCESS: Outbound HTTPS communication with CMK HRMS is working!');
        } else if (res.statusCode === 401) {
          console.log('\n⚠️  401 Unauthorized: The SYNC_TOKEN is invalid or expired. Generate a new key in HRMS Admin.');
        }
      } catch {
        console.log('Raw Response:', data.slice(0, 300));
      }
    });
  });

  req.on('error', (err) => {
    console.error('❌ Network connection to HRMS failed:', err.message);
    console.log('Please verify the Windows laptop has outbound internet access to https://cmkhr.com');
  });

  if (token) {
    req.write(payload);
  }
  req.end();
}

runDiagnostic();
