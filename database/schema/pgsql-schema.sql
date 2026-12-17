--
-- PostgreSQL database dump
--

\restrict t37eCYwbBlE2iEokwZvORyWOwFgAsBesGzftGFXQGvKZvq64Fa0XSEoyk6UBags

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: akun; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.akun (
    id bigint NOT NULL,
    nip character varying(255) NOT NULL,
    username_sso character varying(255),
    password character varying(255) NOT NULL,
    status_akun character varying(20) DEFAULT 'aktif'::character varying NOT NULL,
    terakhir_login timestamp(0) without time zone,
    remember_token character varying(100),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


--
-- Name: akun_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.akun_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: akun_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.akun_id_seq OWNED BY public.akun.id;


--
-- Name: cache; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cache (
    key character varying(255) NOT NULL,
    value text NOT NULL,
    expiration bigint NOT NULL
);


--
-- Name: cache_locks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cache_locks (
    key character varying(255) NOT NULL,
    owner character varying(255) NOT NULL,
    expiration bigint NOT NULL
);


--
-- Name: distribusi_sks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.distribusi_sks (
    id bigint NOT NULL,
    nip character varying(30),
    id_sdm character varying(60) NOT NULL,
    id_tahun_akademik character varying(10) NOT NULL,
    id_jurusan character varying(60),
    nama_jurusan text,
    id_program_studi character varying(60),
    nama_program_studi text,
    id_jenis_kelas character varying(60),
    nama_jenis_kelas text,
    nama_kelas text,
    id_matkul character varying(60),
    nama_matkul text,
    sks numeric(8,2),
    metode_pengajaran text,
    jumlah_dosen smallint,
    wm numeric(8,2) DEFAULT '0'::numeric NOT NULL,
    kelebihan_sks_100 numeric(8,2) DEFAULT '0'::numeric NOT NULL,
    kelebihan_sks_50 numeric(8,2) DEFAULT '0'::numeric NOT NULL,
    kelebihan_tidak_dibayar numeric(8,2) DEFAULT '0'::numeric NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


--
-- Name: distribusi_sks_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.distribusi_sks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: distribusi_sks_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.distribusi_sks_id_seq OWNED BY public.distribusi_sks.id;


--
-- Name: dosen_partime; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dosen_partime (
    nip character varying(255) NOT NULL,
    tarif_kontrak numeric(15,2),
    tanggal_expired date,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


--
-- Name: dosen_semester; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dosen_semester (
    id bigint NOT NULL,
    id_sdm character varying(36) NOT NULL,
    semester character varying(30) NOT NULL,
    nip character varying(255),
    nama character varying(255) NOT NULL,
    nidn character varying(255),
    nuptk character varying(255),
    status_pegawai character varying(255),
    jenis_sdm character varying(255),
    jabatan_fungsional character varying(255),
    golongan character varying(255),
    jenis_tugas character varying(255),
    unit_kerja character varying(255),
    tugas_mulai character varying(255),
    tugas_selesai character varying(255),
    jumlah_tugas_aktif smallint DEFAULT '0'::smallint NOT NULL,
    lebih_dari_satu_tugas boolean DEFAULT false NOT NULL,
    kelompok character varying(5),
    status_pemetaan character varying(20) NOT NULL,
    sks_wajib smallint,
    sks_maks smallint,
    peringatan jsonb,
    ditarik_pada timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    id_smt character varying(10)
);


--
-- Name: dosen_semester_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.dosen_semester_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: dosen_semester_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.dosen_semester_id_seq OWNED BY public.dosen_semester.id;


--
-- Name: dosen_tetap; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dosen_tetap (
    nip character varying(255) NOT NULL,
    golongan character varying(255),
    jabatan_fungsional character varying(255),
    program_studi character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    kelompok_dosen character varying(10),
    tugas_tambahan character varying(255),
    tugas_mulai date,
    tugas_selesai date
);


--
-- Name: failed_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.failed_jobs (
    id bigint NOT NULL,
    uuid character varying(255) NOT NULL,
    connection character varying(255) NOT NULL,
    queue character varying(255) NOT NULL,
    payload text NOT NULL,
    exception text NOT NULL,
    failed_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: failed_jobs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.failed_jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: failed_jobs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.failed_jobs_id_seq OWNED BY public.failed_jobs.id;


--
-- Name: job_batches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.job_batches (
    id character varying(255) NOT NULL,
    name character varying(255) NOT NULL,
    total_jobs integer NOT NULL,
    pending_jobs integer NOT NULL,
    failed_jobs integer NOT NULL,
    failed_job_ids text NOT NULL,
    options text,
    cancelled_at integer,
    created_at integer NOT NULL,
    finished_at integer
);


--
-- Name: jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.jobs (
    id bigint NOT NULL,
    queue character varying(255) NOT NULL,
    payload text NOT NULL,
    attempts smallint NOT NULL,
    reserved_at integer,
    available_at integer NOT NULL,
    created_at integer NOT NULL
);


--
-- Name: jobs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: jobs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.jobs_id_seq OWNED BY public.jobs.id;


--
-- Name: kegiatan_non_pengajaran; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.kegiatan_non_pengajaran (
    id bigint NOT NULL,
    nip character varying(30),
    id_sdm character varying(60) NOT NULL,
    id_smt character varying(5) NOT NULL,
    sumber character varying(30) NOT NULL,
    id_katgiat character varying(20),
    kategori text,
    judul text,
    sks numeric(8,2),
    nilai numeric(10,2),
    status_kegiatan character varying(30),
    id_aktivitas text,
    jenis text,
    program_studi text,
    urutan_dosen smallint,
    kategori_dosen text,
    tanggal_mulai date,
    tanggal_selesai date,
    dosen json,
    mahasiswa json,
    jumlah_mahasiswa smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    judul_aktivitas text,
    semester_aktivitas text,
    jumlah_dosen smallint,
    cara_cocok character varying(30),
    nama_dosen text,
    kode_tarif character varying(40),
    golongan_tarif character varying(4),
    tarif integer,
    persen_tarif smallint,
    jumlah_dibayar integer,
    honor bigint,
    status_honor character varying(20),
    catatan_honor text
);


--
-- Name: kegiatan_non_pengajaran_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.kegiatan_non_pengajaran_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: kegiatan_non_pengajaran_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.kegiatan_non_pengajaran_id_seq OWNED BY public.kegiatan_non_pengajaran.id;


--
-- Name: kelas_bkd; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.kelas_bkd (
    id bigint NOT NULL,
    id_sdm character varying(36) NOT NULL,
    nama_sdm character varying(255),
    id_smt character varying(10) NOT NULL,
    semester character varying(30),
    kode_mata_kuliah character varying(30),
    mata_kuliah character varying(255) NOT NULL,
    kelas character varying(30),
    jenis_kelas character varying(150),
    sks numeric(5,2),
    nama_program_studi character varying(255),
    tatap_muka_realisasi smallint,
    status_team_teaching character varying(30),
    status_bkd character varying(20),
    bkd_selesai smallint DEFAULT '0'::smallint NOT NULL,
    bkd_beban_lebih smallint DEFAULT '0'::smallint NOT NULL,
    jabatan_fungsional character varying(255),
    golongan character varying(255),
    tarif_honor integer,
    status_hasil character varying(20),
    catatan text,
    ditarik_pada timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    sks_dibayar_100 numeric(5,2),
    sks_dibayar_50 numeric(5,2),
    sks_tidak_dibayar numeric(5,2),
    honor_kelebihan numeric(14,2),
    catatan_honor text,
    jumlah_dosen smallint
);


--
-- Name: kelas_bkd_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.kelas_bkd_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: kelas_bkd_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.kelas_bkd_id_seq OWNED BY public.kelas_bkd.id;


--
-- Name: migrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.migrations (
    id integer NOT NULL,
    migration character varying(255) NOT NULL,
    batch integer NOT NULL
);


--
-- Name: migrations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: migrations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.migrations_id_seq OWNED BY public.migrations.id;


--
-- Name: pegawai; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pegawai (
    nip character varying(255) NOT NULL,
    id_sdm character varying(36),
    nama_pegawai character varying(255) NOT NULL,
    email character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    nidn character varying(255),
    nuptk character varying(255),
    nama_status_pegawai character varying(255),
    jenis_sdm character varying(255)
);


--
-- Name: pegawai_role; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pegawai_role (
    nip character varying(255) NOT NULL,
    id_role bigint NOT NULL
);


--
-- Name: personal_access_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.personal_access_tokens (
    id bigint NOT NULL,
    tokenable_type character varying(255) NOT NULL,
    tokenable_id bigint NOT NULL,
    name text NOT NULL,
    token character varying(64) NOT NULL,
    abilities text,
    last_used_at timestamp(0) without time zone,
    expires_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


--
-- Name: personal_access_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.personal_access_tokens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: personal_access_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.personal_access_tokens_id_seq OWNED BY public.personal_access_tokens.id;


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    id_role bigint NOT NULL,
    nama_role character varying(255) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


--
-- Name: roles_id_role_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.roles_id_role_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: roles_id_role_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.roles_id_role_seq OWNED BY public.roles.id_role;


--
-- Name: sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sessions (
    id character varying(255) NOT NULL,
    user_id bigint,
    ip_address character varying(45),
    user_agent text,
    payload text NOT NULL,
    last_activity integer NOT NULL
);


--
-- Name: sinkron_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sinkron_log (
    id bigint NOT NULL,
    id_smt character varying(5) NOT NULL,
    status character varying(20) NOT NULL,
    total integer DEFAULT 0 NOT NULL,
    berhasil integer DEFAULT 0 NOT NULL,
    kosong integer DEFAULT 0 NOT NULL,
    dilewati integer DEFAULT 0 NOT NULL,
    gagal integer DEFAULT 0 NOT NULL,
    pesan text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    sumber character varying(20) DEFAULT 'sister'::character varying NOT NULL
);


--
-- Name: sinkron_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sinkron_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sinkron_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sinkron_log_id_seq OWNED BY public.sinkron_log.id;


--
-- Name: tarif_honor; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tarif_honor (
    id bigint NOT NULL,
    jenis character varying(20),
    pt_kerjasama character varying(100),
    kode_kerjasama character varying(10),
    jenis_kelas character varying(150) NOT NULL,
    jabatan_golongan character varying(150) NOT NULL,
    honor integer NOT NULL,
    tanggal_expired date,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


--
-- Name: tarif_honor_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tarif_honor_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tarif_honor_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tarif_honor_id_seq OWNED BY public.tarif_honor.id;


--
-- Name: tarif_non_pengajaran; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tarif_non_pengajaran (
    id bigint NOT NULL,
    kode character varying(40) NOT NULL,
    kelompok character varying(40) NOT NULL,
    jenis_honor character varying(120) NOT NULL,
    sumber_data character varying(120),
    satuan character varying(40) NOT NULL,
    persen smallint DEFAULT '100'::smallint NOT NULL,
    honor_gol_iv integer NOT NULL,
    honor_gol_iii integer NOT NULL,
    tanggal_expired date,
    catatan text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


--
-- Name: tarif_non_pengajaran_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tarif_non_pengajaran_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tarif_non_pengajaran_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tarif_non_pengajaran_id_seq OWNED BY public.tarif_non_pengajaran.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id_akun bigint NOT NULL,
    nip character varying(255) NOT NULL,
    username_sso character varying(255),
    password character varying(255) NOT NULL,
    status_akun character varying(255) DEFAULT 'aktif'::character varying NOT NULL,
    remember_token character varying(100),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


--
-- Name: users_id_akun_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_akun_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_akun_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_akun_seq OWNED BY public.users.id_akun;


--
-- Name: v_honor_non_pengajaran; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_honor_non_pengajaran AS
 SELECT id,
    nip,
    id_sdm,
    id_smt,
    sumber,
    id_katgiat,
    kategori,
    judul,
    sks,
    nilai,
    status_kegiatan,
    id_aktivitas,
    jenis,
    program_studi,
    urutan_dosen,
    kategori_dosen,
    tanggal_mulai,
    tanggal_selesai,
    dosen,
    mahasiswa,
    jumlah_mahasiswa,
    created_at,
    updated_at,
    judul_aktivitas,
    semester_aktivitas,
    jumlah_dosen,
    cara_cocok,
    nama_dosen,
    kode_tarif,
    golongan_tarif,
    tarif,
    persen_tarif,
    jumlah_dibayar,
    honor,
    status_honor,
    catatan_honor,
    honor AS subtotal,
    count(*) OVER w AS total_mahasiswa,
    COALESCE(sum(honor) FILTER (WHERE ((status_honor)::text = 'dibayar'::text)) OVER w, (0)::numeric) AS total_honor_kegiatan
   FROM public.kegiatan_non_pengajaran k
  WINDOW w AS (PARTITION BY id_smt, id_sdm, id_katgiat, kategori);


--
-- Name: verifikasi_honor; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.verifikasi_honor (
    id bigint NOT NULL,
    id_sdm character varying(36) NOT NULL,
    id_smt character varying(10) NOT NULL,
    status character varying(20) DEFAULT 'belum'::character varying NOT NULL,
    catatan text,
    diverifikasi_oleh character varying(255),
    diverifikasi_pada timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    bruto_saat_verifikasi bigint
);


--
-- Name: verifikasi_honor_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.verifikasi_honor_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: verifikasi_honor_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.verifikasi_honor_id_seq OWNED BY public.verifikasi_honor.id;


--
-- Name: verifikasi_honor_non_pengajaran; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.verifikasi_honor_non_pengajaran (
    id bigint NOT NULL,
    id_sdm character varying(36) NOT NULL,
    id_smt character varying(10) NOT NULL,
    status character varying(20) DEFAULT 'belum'::character varying NOT NULL,
    catatan text,
    diverifikasi_oleh character varying(255),
    diverifikasi_pada timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    bruto_saat_verifikasi bigint
);


--
-- Name: verifikasi_honor_non_pengajaran_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.verifikasi_honor_non_pengajaran_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: verifikasi_honor_non_pengajaran_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.verifikasi_honor_non_pengajaran_id_seq OWNED BY public.verifikasi_honor_non_pengajaran.id;


--
-- Name: akun id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.akun ALTER COLUMN id SET DEFAULT nextval('public.akun_id_seq'::regclass);


--
-- Name: distribusi_sks id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.distribusi_sks ALTER COLUMN id SET DEFAULT nextval('public.distribusi_sks_id_seq'::regclass);


--
-- Name: dosen_semester id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dosen_semester ALTER COLUMN id SET DEFAULT nextval('public.dosen_semester_id_seq'::regclass);


--
-- Name: failed_jobs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.failed_jobs ALTER COLUMN id SET DEFAULT nextval('public.failed_jobs_id_seq'::regclass);


--
-- Name: jobs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jobs ALTER COLUMN id SET DEFAULT nextval('public.jobs_id_seq'::regclass);


--
-- Name: kegiatan_non_pengajaran id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.kegiatan_non_pengajaran ALTER COLUMN id SET DEFAULT nextval('public.kegiatan_non_pengajaran_id_seq'::regclass);


--
-- Name: kelas_bkd id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.kelas_bkd ALTER COLUMN id SET DEFAULT nextval('public.kelas_bkd_id_seq'::regclass);


--
-- Name: migrations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.migrations ALTER COLUMN id SET DEFAULT nextval('public.migrations_id_seq'::regclass);


--
-- Name: personal_access_tokens id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_access_tokens ALTER COLUMN id SET DEFAULT nextval('public.personal_access_tokens_id_seq'::regclass);


--
-- Name: roles id_role; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles ALTER COLUMN id_role SET DEFAULT nextval('public.roles_id_role_seq'::regclass);


--
-- Name: sinkron_log id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sinkron_log ALTER COLUMN id SET DEFAULT nextval('public.sinkron_log_id_seq'::regclass);


--
-- Name: tarif_honor id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarif_honor ALTER COLUMN id SET DEFAULT nextval('public.tarif_honor_id_seq'::regclass);


--
-- Name: tarif_non_pengajaran id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarif_non_pengajaran ALTER COLUMN id SET DEFAULT nextval('public.tarif_non_pengajaran_id_seq'::regclass);


--
-- Name: users id_akun; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id_akun SET DEFAULT nextval('public.users_id_akun_seq'::regclass);


--
-- Name: verifikasi_honor id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verifikasi_honor ALTER COLUMN id SET DEFAULT nextval('public.verifikasi_honor_id_seq'::regclass);


--
-- Name: verifikasi_honor_non_pengajaran id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verifikasi_honor_non_pengajaran ALTER COLUMN id SET DEFAULT nextval('public.verifikasi_honor_non_pengajaran_id_seq'::regclass);


--
-- Name: akun akun_nip_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.akun
    ADD CONSTRAINT akun_nip_unique UNIQUE (nip);


--
-- Name: akun akun_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.akun
    ADD CONSTRAINT akun_pkey PRIMARY KEY (id);


--
-- Name: akun akun_username_sso_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.akun
    ADD CONSTRAINT akun_username_sso_unique UNIQUE (username_sso);


--
-- Name: cache_locks cache_locks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cache_locks
    ADD CONSTRAINT cache_locks_pkey PRIMARY KEY (key);


--
-- Name: cache cache_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cache
    ADD CONSTRAINT cache_pkey PRIMARY KEY (key);


--
-- Name: distribusi_sks distribusi_sks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.distribusi_sks
    ADD CONSTRAINT distribusi_sks_pkey PRIMARY KEY (id);


--
-- Name: dosen_partime dosen_partime_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dosen_partime
    ADD CONSTRAINT dosen_partime_pkey PRIMARY KEY (nip);


--
-- Name: dosen_semester dosen_semester_id_sdm_id_smt_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dosen_semester
    ADD CONSTRAINT dosen_semester_id_sdm_id_smt_unique UNIQUE (id_sdm, id_smt);


--
-- Name: dosen_semester dosen_semester_id_sdm_semester_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dosen_semester
    ADD CONSTRAINT dosen_semester_id_sdm_semester_unique UNIQUE (id_sdm, semester);


--
-- Name: dosen_semester dosen_semester_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dosen_semester
    ADD CONSTRAINT dosen_semester_pkey PRIMARY KEY (id);


--
-- Name: dosen_tetap dosen_tetap_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dosen_tetap
    ADD CONSTRAINT dosen_tetap_pkey PRIMARY KEY (nip);


--
-- Name: failed_jobs failed_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.failed_jobs
    ADD CONSTRAINT failed_jobs_pkey PRIMARY KEY (id);


--
-- Name: failed_jobs failed_jobs_uuid_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.failed_jobs
    ADD CONSTRAINT failed_jobs_uuid_unique UNIQUE (uuid);


--
-- Name: job_batches job_batches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_batches
    ADD CONSTRAINT job_batches_pkey PRIMARY KEY (id);


--
-- Name: jobs jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_pkey PRIMARY KEY (id);


--
-- Name: kegiatan_non_pengajaran kegiatan_non_pengajaran_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.kegiatan_non_pengajaran
    ADD CONSTRAINT kegiatan_non_pengajaran_pkey PRIMARY KEY (id);


--
-- Name: kelas_bkd kelas_bkd_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.kelas_bkd
    ADD CONSTRAINT kelas_bkd_pkey PRIMARY KEY (id);


--
-- Name: migrations migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.migrations
    ADD CONSTRAINT migrations_pkey PRIMARY KEY (id);


--
-- Name: pegawai pegawai_email_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pegawai
    ADD CONSTRAINT pegawai_email_unique UNIQUE (email);


--
-- Name: pegawai pegawai_id_sdm_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pegawai
    ADD CONSTRAINT pegawai_id_sdm_unique UNIQUE (id_sdm);


--
-- Name: pegawai pegawai_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pegawai
    ADD CONSTRAINT pegawai_pkey PRIMARY KEY (nip);


--
-- Name: pegawai_role pegawai_role_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pegawai_role
    ADD CONSTRAINT pegawai_role_pkey PRIMARY KEY (nip, id_role);


--
-- Name: personal_access_tokens personal_access_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_access_tokens
    ADD CONSTRAINT personal_access_tokens_pkey PRIMARY KEY (id);


--
-- Name: personal_access_tokens personal_access_tokens_token_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_access_tokens
    ADD CONSTRAINT personal_access_tokens_token_unique UNIQUE (token);


--
-- Name: roles roles_nama_role_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_nama_role_unique UNIQUE (nama_role);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id_role);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: sinkron_log sinkron_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sinkron_log
    ADD CONSTRAINT sinkron_log_pkey PRIMARY KEY (id);


--
-- Name: tarif_honor tarif_honor_jenis_kelas_jabatan_golongan_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarif_honor
    ADD CONSTRAINT tarif_honor_jenis_kelas_jabatan_golongan_unique UNIQUE (jenis_kelas, jabatan_golongan);


--
-- Name: tarif_honor tarif_honor_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarif_honor
    ADD CONSTRAINT tarif_honor_pkey PRIMARY KEY (id);


--
-- Name: tarif_non_pengajaran tarif_non_pengajaran_kode_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarif_non_pengajaran
    ADD CONSTRAINT tarif_non_pengajaran_kode_unique UNIQUE (kode);


--
-- Name: tarif_non_pengajaran tarif_non_pengajaran_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tarif_non_pengajaran
    ADD CONSTRAINT tarif_non_pengajaran_pkey PRIMARY KEY (id);


--
-- Name: users users_nip_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_nip_unique UNIQUE (nip);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id_akun);


--
-- Name: users users_username_sso_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_sso_unique UNIQUE (username_sso);


--
-- Name: verifikasi_honor verifikasi_honor_id_sdm_id_smt_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verifikasi_honor
    ADD CONSTRAINT verifikasi_honor_id_sdm_id_smt_unique UNIQUE (id_sdm, id_smt);


--
-- Name: verifikasi_honor_non_pengajaran verifikasi_honor_non_pengajaran_id_sdm_id_smt_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verifikasi_honor_non_pengajaran
    ADD CONSTRAINT verifikasi_honor_non_pengajaran_id_sdm_id_smt_unique UNIQUE (id_sdm, id_smt);


--
-- Name: verifikasi_honor_non_pengajaran verifikasi_honor_non_pengajaran_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verifikasi_honor_non_pengajaran
    ADD CONSTRAINT verifikasi_honor_non_pengajaran_pkey PRIMARY KEY (id);


--
-- Name: verifikasi_honor verifikasi_honor_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verifikasi_honor
    ADD CONSTRAINT verifikasi_honor_pkey PRIMARY KEY (id);


--
-- Name: cache_expiration_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cache_expiration_index ON public.cache USING btree (expiration);


--
-- Name: cache_locks_expiration_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cache_locks_expiration_index ON public.cache_locks USING btree (expiration);


--
-- Name: distribusi_sks_id_sdm_id_tahun_akademik_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX distribusi_sks_id_sdm_id_tahun_akademik_index ON public.distribusi_sks USING btree (id_sdm, id_tahun_akademik);


--
-- Name: dosen_semester_id_smt_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX dosen_semester_id_smt_index ON public.dosen_semester USING btree (id_smt);


--
-- Name: dosen_semester_nip_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX dosen_semester_nip_index ON public.dosen_semester USING btree (nip);


--
-- Name: dosen_semester_semester_kelompok_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX dosen_semester_semester_kelompok_index ON public.dosen_semester USING btree (semester, kelompok);


--
-- Name: failed_jobs_connection_queue_failed_at_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX failed_jobs_connection_queue_failed_at_index ON public.failed_jobs USING btree (connection, queue, failed_at);


--
-- Name: jobs_queue_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX jobs_queue_index ON public.jobs USING btree (queue);


--
-- Name: kegiatan_non_pengajaran_id_sdm_id_smt_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX kegiatan_non_pengajaran_id_sdm_id_smt_index ON public.kegiatan_non_pengajaran USING btree (id_sdm, id_smt);


--
-- Name: kegiatan_non_pengajaran_id_smt_id_katgiat_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX kegiatan_non_pengajaran_id_smt_id_katgiat_index ON public.kegiatan_non_pengajaran USING btree (id_smt, id_katgiat);


--
-- Name: kelas_bkd_id_sdm_id_smt_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX kelas_bkd_id_sdm_id_smt_index ON public.kelas_bkd USING btree (id_sdm, id_smt);


--
-- Name: kelas_bkd_id_smt_status_hasil_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX kelas_bkd_id_smt_status_hasil_index ON public.kelas_bkd USING btree (id_smt, status_hasil);


--
-- Name: personal_access_tokens_expires_at_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX personal_access_tokens_expires_at_index ON public.personal_access_tokens USING btree (expires_at);


--
-- Name: personal_access_tokens_tokenable_type_tokenable_id_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX personal_access_tokens_tokenable_type_tokenable_id_index ON public.personal_access_tokens USING btree (tokenable_type, tokenable_id);


--
-- Name: sessions_last_activity_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sessions_last_activity_index ON public.sessions USING btree (last_activity);


--
-- Name: sessions_user_id_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sessions_user_id_index ON public.sessions USING btree (user_id);


--
-- Name: tarif_honor_jenis_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tarif_honor_jenis_index ON public.tarif_honor USING btree (jenis);


--
-- Name: akun akun_nip_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.akun
    ADD CONSTRAINT akun_nip_foreign FOREIGN KEY (nip) REFERENCES public.pegawai(nip) ON DELETE CASCADE;


--
-- Name: dosen_partime dosen_partime_nip_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dosen_partime
    ADD CONSTRAINT dosen_partime_nip_foreign FOREIGN KEY (nip) REFERENCES public.pegawai(nip) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: dosen_tetap dosen_tetap_nip_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dosen_tetap
    ADD CONSTRAINT dosen_tetap_nip_foreign FOREIGN KEY (nip) REFERENCES public.pegawai(nip) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: pegawai_role pegawai_role_id_role_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pegawai_role
    ADD CONSTRAINT pegawai_role_id_role_foreign FOREIGN KEY (id_role) REFERENCES public.roles(id_role) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: pegawai_role pegawai_role_nip_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pegawai_role
    ADD CONSTRAINT pegawai_role_nip_foreign FOREIGN KEY (nip) REFERENCES public.pegawai(nip) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: users users_nip_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_nip_foreign FOREIGN KEY (nip) REFERENCES public.pegawai(nip) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict t37eCYwbBlE2iEokwZvORyWOwFgAsBesGzftGFXQGvKZvq64Fa0XSEoyk6UBags

