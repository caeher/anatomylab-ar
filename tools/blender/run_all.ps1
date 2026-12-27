$ErrorActionPreference = 'Stop'
$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$source = Join-Path $root 'Esqueleto humano.blend'
$expected = 'f62632b8d15d5f5319414c80e2355d3db8016da53667078a5a2abe18047d0836'
function Assert-BonesSource {
    if ((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $expected) {
        throw 'Unexpected source SHA-256'
    }
}
function Invoke-BonesStage([string]$Stage, [string]$Sex = '') {
    Write-Host "Running $Stage $Sex"
    $parameters = @('-b','--factory-startup','--python-exit-code','1','--python',
                    (Join-Path $PSScriptRoot "$Stage.py"),'--','--root',$root)
    if ($Sex) { $parameters += @('--sex',$Sex) }
    & $blender @parameters
    if ($LASTEXITCODE -ne 0) { throw "Failed $Stage $Sex" }
}
Assert-BonesSource
try {
    Invoke-BonesStage '00_preflight'
    Invoke-BonesStage '01_scale_reference'
    Invoke-BonesStage '02_build_female_master'
    Invoke-BonesStage '03_build_ar' 'male'
    Invoke-BonesStage '03_build_ar' 'female'
    Invoke-BonesStage '04_build_catalog'
    Invoke-BonesStage '05_verify'
    Invoke-BonesStage '06_render_verification'
    Invoke-BonesStage '07_roundtrip'
} finally {
    Assert-BonesSource
}
