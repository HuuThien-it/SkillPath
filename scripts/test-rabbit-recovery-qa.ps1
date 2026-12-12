param(
    [Parameter(Mandatory)] [string] $RabbitCtl,
    [Parameter(Mandatory)] [string] $Mysql,
    [ValidatePattern('^skillpath_(v321_[a-z0-9_]+|full_audit)_qa_[0-9]+$')] [string] $QaSchema = 'skillpath_v321_search_qa_20261212',
    [ValidatePattern('^skillpath_v321_qa@localhost$')] [string] $QaNode = 'skillpath_v321_qa@localhost',
    [ValidateSet(18090,18091,18092)] [int] $QaPort = 18090,
    [string] $Fixture = 'backend/target/work-qa-fixture.json'
)
$ErrorActionPreference = 'Stop'
if ($QaPort -eq 8080) { throw 'Use the isolated QA backend' }
if (-not $env:SKILLPATH_QA_ADMIN_PASSWORD -or -not $env:DB_USERNAME) { throw 'QA credentials are required' }
$api = "http://127.0.0.1:$QaPort/api"
$fixturePath = Join-Path $PSScriptRoot ('../' + $Fixture)
$accounts = Get-Content -Raw -LiteralPath $fixturePath | ConvertFrom-Json
$priorMysqlPassword = $env:MYSQL_PWD
$env:MYSQL_PWD = $env:DB_PASSWORD

function Request($Path, $Method, $Token, $Payload) {
    $parameters = @{Uri = "$api$Path"; Method=$Method; TimeoutSec=8}
    if ($Token) { $parameters.Headers = @{Authorization="Bearer $Token"} }
    if ($null -ne $Payload) {
        $parameters.Body = $Payload | ConvertTo-Json -Compress
        $parameters.ContentType = 'application/json; charset=utf-8'
    }
    try { Invoke-RestMethod @parameters }
    catch { throw "QA request $Method $Path failed. $($_.ErrorDetails.Message)" }
}

function Read-State($EmployeeId) {
    $query = "SELECT d.id,d.state,COALESCE(d.error_code,'') FROM notification_channel_delivery d JOIN notification_outbox n ON n.id=d.notification_id WHERE n.kind='ORG_MANAGER_CHANGED' AND n.recipient_id=$EmployeeId AND d.channel='INAPP' ORDER BY d.id DESC LIMIT 1"
    $row = & $Mysql --no-defaults --host=127.0.0.1 --user=$env:DB_USERNAME --database=$QaSchema --batch --skip-column-names --execute=$query
    if ($LASTEXITCODE -ne 0) { throw 'QA state query failed' }
    if (-not $row) { return @(0,'ABSENT','') }
    return $row -split "`t"
}

function Wait-For($Check, $MaximumSeconds) {
    $watch = [Diagnostics.Stopwatch]::StartNew()
    while ($watch.Elapsed.TotalSeconds -lt $MaximumSeconds) {
        if (& $Check) { return $watch.ElapsedMilliseconds }
        Start-Sleep -Milliseconds 300
    }
    throw 'Expected notification state was not reached'
}

$stopped = $false
$changedAssignment = $false
try {
    $admin = (Request '/auth/login' POST '' @{username=$accounts.admin;password=$env:SKILLPATH_QA_ADMIN_PASSWORD}).token
    $employeeToken = (Request '/auth/login' POST '' @{username=$accounts.employee;password=$env:SKILLPATH_QA_ADMIN_PASSWORD}).token
    $employeeId = [long](Request '/profile/me' GET $employeeToken $null).id
    $manager = Request '/users' POST $admin @{
        role='MANAGER'; username=('wqa_recovery_' + [guid]::NewGuid().ToString('N').Substring(0,8))
        fullName='QA Broker Recovery'; password=$env:SKILLPATH_QA_ADMIN_PASSWORD
    }
    $before = Request ("/manager-assignments/$employeeId") GET $admin $null
    if ($before.employee.departmentId) {
        $null = Request ("/departments/members/" + $manager.id) PUT $admin @{
            departmentId=$before.employee.departmentId
        }
    }
    $priorId = [long](Read-State $employeeId)[0]
    & $RabbitCtl -n $QaNode --timeout 15 stop_app
    if ($LASTEXITCODE -ne 0) { throw 'Unable to stop only the QA broker app' }
    $stopped = $true

    $null = Request ("/manager-assignments/$employeeId") PUT $admin @{managerId=$manager.id}
    $changedAssignment = $true
    $failureMs = Wait-For {
        $row = Read-State $employeeId
        [long]$row[0] -gt $priorId -and $row[1] -eq 'PENDING' -and $row[2] -eq 'BROKER_UNAVAILABLE'
    } 20
    & $RabbitCtl -n $QaNode --timeout 15 start_app
    if ($LASTEXITCODE -ne 0) { throw 'Unable to restart the QA broker app' }
    $stopped = $false
    $recoveryMs = Wait-For {
        $row = Read-State $employeeId
        [long]$row[0] -gt $priorId -and $row[1] -eq 'DONE'
    } 35
    $notifications = Request '/notifications?kind=ORG_MANAGER_CHANGED' GET $employeeToken $null
    if (-not $notifications.items) { throw 'Recovered notification is missing in the recipient API' }
    [pscustomobject]@{FirstBrokerFailureMs=$failureMs; RecoveryAfterStartupMs=$recoveryMs; Result='PASS'}
} finally {
    if ($stopped) { & $RabbitCtl -n $QaNode --timeout 15 start_app }
    if ($changedAssignment -and $before.assignment.managerId) {
        $null = Request ("/manager-assignments/$employeeId") PUT $admin @{managerId=$before.assignment.managerId}
    }
    $env:MYSQL_PWD = $priorMysqlPassword
}
