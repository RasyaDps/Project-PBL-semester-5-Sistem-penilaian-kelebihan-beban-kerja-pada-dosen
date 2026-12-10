<?php

namespace App\Models;

use Laravel\Sanctum\HasApiTokens;
use Illuminate\Foundation\Auth\User as Authenticatable;

class User extends Authenticatable
{
    use HasApiTokens;

    protected $table = 'users';
    protected $primaryKey = 'id_akun';

    protected $fillable = [
        'nip',
        'username_sso',
        'password',
        'status_akun'
    ];

    protected $hidden = ['password', 'remember_token'];
    protected $casts = ['password' => 'hashed'];

    public function pegawai()
    {
        return $this->belongsTo(Pegawai::class, 'nip', 'nip');
    }

    // Cocokkan username dari SSO dengan akun lokal
    public static function cariDariUsernameSso(string $username): ?self
    {
        $kecil = mb_strtolower(trim($username));

        $user = static::whereRaw('LOWER(username_sso) = ?', [$kecil])->first();

        if ($user) {
            return $user;
        }

        $pegawai = Pegawai::find(trim($username))
            ?? Pegawai::whereRaw('LOWER(email) = ?', [$kecil])->first();

        return $pegawai?->akun;
    }
}