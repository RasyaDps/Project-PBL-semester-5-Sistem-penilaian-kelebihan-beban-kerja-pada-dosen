<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\SsoController;
use App\Http\Controllers\SsoDebugController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\SisterBkdController;
use App\Http\Controllers\Api\PegawaiController;

Route::prefix('api')->group(function () {
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');

    Route::middleware('auth')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/select-role', [AuthController::class, 'selectRole']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });
});

Route::get('/sso/login', [SsoController::class, 'login']);
Route::get('/sso/callback', [SsoController::class, 'callback']);
Route::get('/sso/logout', [SsoController::class, 'logout']);

if (app()->environment('local')) {
    Route::get('/sso/debug', [SsoDebugController::class, 'login']);
    Route::get('/sso/debug/callback', [SsoDebugController::class, 'callback']);
}

Route::view('/{any?}', 'welcome')->where('any', '^(?!api|sso).*$');
Route::get('/sync-bkd-ajar', [SisterBkdController::class, 'syncDataAjar']);



Route::get('roles', [PegawaiController::class, 'roles']);
Route::get('pegawai', [PegawaiController::class, 'index']);
Route::post('pegawai/cari-sister', [PegawaiController::class, 'cariSister']);
Route::post('pegawai', [PegawaiController::class, 'store']);
Route::put('pegawai/{nip}', [PegawaiController::class, 'update']);
Route::delete('pegawai/{nip}', [PegawaiController::class, 'destroy']);