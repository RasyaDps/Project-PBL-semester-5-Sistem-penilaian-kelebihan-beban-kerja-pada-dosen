<?php
use App\Http\Controllers\Api\TarifHonorController;
use App\Http\Controllers\Api\PegawaiController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\HonorController;
use App\Http\Controllers\Api\SinkronController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\TarifNonPengajaranController;
use App\Http\Controllers\Api\HonorNonPengajaranController;
use App\Http\Controllers\Api\DistribusiSksController;
use App\Http\Controllers\Api\VerifikasiHonorController;
use App\Http\Controllers\Api\PegawaiAcademiaController;
use App\Http\Controllers\Api\HonorMingguanController;


Route::get('roles', [PegawaiController::class, 'roles']);
Route::get('pegawai', [PegawaiController::class, 'index']);
Route::post('pegawai/cari-sister', [PegawaiController::class, 'cariSister']);
Route::post('pegawai', [PegawaiController::class, 'store']);
Route::put('pegawai/{nip}', [PegawaiController::class, 'update']);
Route::delete('pegawai/{nip}', [PegawaiController::class, 'destroy']);

Route::get('tarif-honor/opsi', [TarifHonorController::class, 'opsi']);
Route::get('tarif-honor', [TarifHonorController::class, 'index']);
Route::post('tarif-honor', [TarifHonorController::class, 'store']);
Route::put('tarif-honor/{id}', [TarifHonorController::class, 'update']);
Route::delete('tarif-honor/{id}', [TarifHonorController::class, 'destroy']);

Route::get('semester', [SinkronController::class, 'semester']);
Route::get('sinkron/dosen', [SinkronController::class, 'dosen']);
Route::post('sinkron/proses', [SinkronController::class, 'proses']);
Route::get('honor', [HonorController::class, 'index']);
Route::get('honor/{idSdm}', [HonorController::class, 'show']); 
Route::get('sinkron/riwayat', [SinkronController::class, 'riwayat']);
Route::post('sinkron/riwayat', [SinkronController::class, 'catat']);

Route::get('semester', [SinkronController::class, 'semester']);
Route::get('sinkron/dosen', [SinkronController::class, 'dosen']);
Route::post('sinkron/proses', [SinkronController::class, 'proses']);
Route::get('sinkron/riwayat', [SinkronController::class, 'riwayat']);
Route::post('sinkron/riwayat', [SinkronController::class, 'catat']);

Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::middleware(['web', 'auth:akun'])->group(function () {
    Route::get('auth/me', [AuthController::class, 'me']);
    Route::post('auth/logout', [AuthController::class, 'logout']);
    Route::get('auth/profil', [AuthController::class, 'profil']);

    Route::get('tarif-non-pengajaran', [TarifNonPengajaranController::class, 'index']);
Route::put('tarif-non-pengajaran/{id}', [TarifNonPengajaranController::class, 'update']);

Route::post('sinkron/proses-non-pengajaran', [SinkronController::class, 'prosesNonPengajaran']);

Route::get('honor-non-pengajaran', [HonorNonPengajaranController::class, 'index']);
Route::get('honor-non-pengajaran/{idSdm}', [HonorNonPengajaranController::class, 'show']);

Route::get('honor-saya', [HonorController::class, 'saya']);
Route::get('honor-non-pengajaran-saya', [HonorNonPengajaranController::class, 'saya']);

Route::post('verifikasi-honor/{jenis}', [VerifikasiHonorController::class, 'simpan']);
Route::post('sinkron/proses-academia', [SinkronController::class, 'prosesAcademia']);

Route::get('pegawai/academia/halaman', [PegawaiAcademiaController::class, 'halaman']);
Route::post('pegawai/academia/proses', [PegawaiAcademiaController::class, 'proses']);

Route::get('honor-mingguan', [HonorMingguanController::class, 'index']);
Route::get('honor-mingguan-saya', [HonorMingguanController::class, 'saya']);
Route::get('honor-mingguan/{idSdm}', [HonorMingguanController::class, 'show']);

Route::post('tarif-honor/sinkron-academia', [TarifHonorController::class, 'sinkronAcademia']);
});