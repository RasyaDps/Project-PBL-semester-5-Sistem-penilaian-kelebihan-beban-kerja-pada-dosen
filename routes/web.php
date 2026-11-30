<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\SsoController;
use App\Http\Controllers\SsoDebugController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\SisterBkdController;
use App\Http\Controllers\Api\PegawaiController;
use App\Http\Controllers\Api\AuthController as ApiAuthController;
use App\Http\Controllers\Api\DistribusiSksController;


Route::prefix('api')->group(function () {
    // login biasa (NIP + password), sesi guard "akun"
    Route::post('auth/login', [ApiAuthController::class, 'login'])->middleware('throttle:10,1');

    Route::middleware('auth:akun')->group(function () {
        Route::get('auth/me', [ApiAuthController::class, 'me']);
        Route::post('auth/logout', [ApiAuthController::class, 'logout']);
        Route::get('auth/profil', [ApiAuthController::class, 'profil']);

        Route::get('distribusi-sks', [DistribusiSksController::class, 'index']);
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

