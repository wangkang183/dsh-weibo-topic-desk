param(
  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]]$NodeArgs
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$envArgsJson = ConvertTo-Json -InputObject @($NodeArgs) -Compress
$script = @'
const { spawnSync } = require('node:child_process');
const args = JSON.parse(process.env.WBD_NODE_ARGS_JSON || '[]');
const r = spawnSync(process.env.DSH_NODE_EXECUTABLE, args, {
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  stdio: 'inherit',
  windowsHide: true,
});
process.exit(r.status ?? 1);
'@
$psi = [System.Diagnostics.ProcessStartInfo]::new($env:DSH_NODE_EXECUTABLE)
$psi.ArgumentList.Add('-e')
$psi.ArgumentList.Add($script)
$psi.Environment['ELECTRON_RUN_AS_NODE'] = '1'
$psi.Environment['WBD_NODE_ARGS_JSON'] = $envArgsJson
$psi.UseShellExecute = $false
$psi.RedirectStandardOutput = $true
$psi.RedirectStandardError = $true
$psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
$psi.StandardErrorEncoding = [System.Text.Encoding]::UTF8
$psi.WorkingDirectory = (Get-Location).Path
$process = [System.Diagnostics.Process]::Start($psi)
$stderr = $process.StandardError.ReadToEndAsync()
$stdout = $process.StandardOutput.ReadToEnd()
$process.WaitForExit()
[Console]::Out.Write($stdout)
[Console]::Error.Write($stderr.Result)
exit $process.ExitCode
