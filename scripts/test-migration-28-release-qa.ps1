param([Parameter(Mandatory)][string] $Mysql)
$ErrorActionPreference = 'Stop'
$schema = 'skillpath_release_qa_20261213'
$fixture = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot '../backend/target/release-qa/fixture.json') | ConvertFrom-Json
if ($fixture.employee -notmatch '^rel_tanvlog_[a-z0-9]+$' -or $fixture.manager -notmatch '^rel_replace_[a-z0-9]+$') {
    throw 'Expected synthetic release QA fixture'
}
$seed = @"
START TRANSACTION;
SET @employee=(SELECT id FROM user_accounts WHERE username='$($fixture.employee)');
SET @manager=(SELECT id FROM user_accounts WHERE username='$($fixture.manager)');
SET @otherManager=(SELECT id FROM user_accounts WHERE username=REPLACE('$($fixture.manager)','rel_replace_','rel_mgr_'));
SET @assignedAt=(SELECT assigned_at FROM employee_manager_assignments WHERE employee_id=@employee);
SET @assignedBy=(SELECT assigned_by FROM employee_manager_assignments WHERE employee_id=@employee);
SET @department=(SELECT department_id FROM user_accounts WHERE id=@employee);
SET @otherDepartment=(SELECT id FROM departments WHERE id<>@department ORDER BY id DESC LIMIT 1);
SET @role=(SELECT role_id FROM staffing_assignments WHERE id=$([long]$fixture.assignment));
INSERT INTO staffing_proposals(role_id,employee_id,manager_id) VALUES (@role,@employee,@manager);
SET @proposal=LAST_INSERT_ID();
SAVEPOINT original_proposal;
"@
$cases = [ordered]@{
    employee_lock = @('UPDATE user_accounts SET active=0 WHERE id=@employee', 'UPDATE user_accounts SET active=1 WHERE id=@employee', 'EMPLOYEE_INACTIVE')
    employee_role = @("UPDATE user_accounts SET role='HR' WHERE id=@employee", "UPDATE user_accounts SET role='EMPLOYEE' WHERE id=@employee", 'EMPLOYEE_INACTIVE')
    employee_move = @('UPDATE user_accounts SET department_id=@otherDepartment WHERE id=@employee', 'UPDATE user_accounts SET department_id=@department WHERE id=@employee', 'MANAGER_SCOPE_REVOKED')
    manager_lock = @('UPDATE user_accounts SET active=0 WHERE id=@manager', 'UPDATE user_accounts SET active=1 WHERE id=@manager', 'MANAGER_SCOPE_REVOKED')
    manager_role = @("UPDATE user_accounts SET role='HR' WHERE id=@manager", "UPDATE user_accounts SET role='MANAGER' WHERE id=@manager", 'MANAGER_SCOPE_REVOKED')
    manager_move = @('UPDATE user_accounts SET department_id=@otherDepartment WHERE id=@manager', 'UPDATE user_accounts SET department_id=@department WHERE id=@manager', 'MANAGER_SCOPE_REVOKED')
    reassignment = @('UPDATE employee_manager_assignments SET manager_id=@otherManager WHERE employee_id=@employee', 'UPDATE employee_manager_assignments SET manager_id=@manager WHERE employee_id=@employee', 'MANAGER_SCOPE_REVOKED')
    removal = @('DELETE FROM employee_manager_assignments WHERE employee_id=@employee', 'INSERT INTO employee_manager_assignments(employee_id,manager_id,assigned_by,assigned_at) VALUES (@employee,@manager,@assignedBy,@assignedAt)', 'MANAGER_SCOPE_REVOKED')
}
$sql = @($seed)
foreach ($key in $cases.Keys) {
    $change = $cases[$key][0]
    $restore = $cases[$key][1]
    $sql += "$change; $change; $restore;"
    $sql += "SELECT '$key',p.status,p.closure_reason,COUNT(e.id),SUM(e.actor_id IS NULL AND e.reason=p.closure_reason AND e.recorded_at IS NOT NULL),p.version FROM staffing_proposals p LEFT JOIN staffing_proposal_events e ON e.proposal_id=p.id AND e.status='CLOSED' WHERE p.id=@proposal GROUP BY p.id;"
    $sql += "ROLLBACK TO SAVEPOINT original_proposal;"
    $sql += "SELECT 'rollback_$key',p.status,'-',(SELECT COUNT(*) FROM staffing_proposal_events WHERE proposal_id=@proposal),0,p.version FROM staffing_proposals p WHERE p.id=@proposal;"
}
$sql += 'ROLLBACK;'
$prior = $env:MYSQL_PWD
try {
    $env:MYSQL_PWD = $env:DB_PASSWORD
    $rows = ($sql -join [Environment]::NewLine) | & $Mysql --no-defaults --host=127.0.0.1 --user=$env:DB_USERNAME --database=$schema --batch --skip-column-names
    if ($LASTEXITCODE -ne 0) { throw 'Migration 28 QA SQL failed' }
    if ($rows.Count -ne (2*$cases.Count)) { throw 'A scenario produced no evidence' }
    foreach ($row in $rows) {
        $parts = $row -split "`t"
        if ($parts[0].StartsWith('rollback_')) {
            if (($parts[1..5] -join '|') -ne 'PENDING|-|0|0|0') { throw "Rollback failed: $row" }
        } elseif (($parts[1..5] -join '|') -ne "CLOSED|$($cases[$parts[0]][2])|1|1|1") {
            throw "Unexpected closure: $row"
        }
    }
    $rows
} finally { $env:MYSQL_PWD = $prior }
