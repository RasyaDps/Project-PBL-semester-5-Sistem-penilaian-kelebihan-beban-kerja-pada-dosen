<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

/**
 * Akun login (tabel akun, 1:1 dengan pegawai). Dipakai Sanctum untuk membuat dan memeriksa token.
 */
class Akun extends Authenticatable
{
    use HasApiTokens;

    protected $table = 'akun';

    protected $fillable = ['nip', 'username_sso', 'password', 'status_akun', 'terakhir_login'];

    protected $hidden = ['password', 'remember_token'];
}