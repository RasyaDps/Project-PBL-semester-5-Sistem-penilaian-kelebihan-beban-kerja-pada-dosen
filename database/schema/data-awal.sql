--
-- PostgreSQL database dump
--

\restrict A87dFQTJa7ulMm20azsaUURVa6uhCMrCDujleEtSy6eChc79E5jRYrz46jCb9Bz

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

--
-- Data for Name: migrations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.migrations (id, migration, batch) FROM stdin;
1	0001_01_01_000002_create_jobs_table	1
2	2026_10_27_000001_create_integria_core_tables	1
3	2026_10_27_135106_create_sessions_table	1
4	2026_11_01_155749_create_cache_table	1
5	2026_11_16_055609_update_pegawai_dan_buat_dosen_semester	1
6	2026_11_16_064302_create_tarif_honor_table	2
7	2026_11_16_091402_create_kelas_bkd_table	3
8	2026_11_17_000003_add_id_smt_to_dosen_semester_table	4
9	2026_11_17_000002_add_honor_to_kelas_bkd_table	5
10	2026_11_17_111155_create_akun_table	6
11	2026_11_18_035558_hapus_strip_dari_jabatan_tarif_honor	7
12	2026_11_19_080556_add_jumlah_dosen_dan_verifikasi_honor	8
13	2026_11_19_080709_create_sinkron_log_table	8
14	2026_11_23_013208_create_personal_access_tokens_table	9
15	2026_11_24_124005_create_tarif_non_pengajaran_table	10
16	2026_11_24_165125_kegiatan_non_pengajaran_table	11
17	2026_11_24_165937_kegiatan_non_pengajaran_table	12
18	2026_11_25_024838_ubah_kegiatan_non_pengajaran_dasar_bkd	13
19	2026_11_25_030730_add_nama_dosen_to_kegiatan_non_pengajaran	14
20	2026_11_26_005257_add_honor_to_kegiatan_non_pengajaran	15
21	2026_11_26_005518_add_honor_to_kegiatan_non_pengajaran	16
22	2026_11_26_032339_create_view_honor_non_pengajaran	17
23	2026_11_26_143114_perlebar_kolom_teks_kegiatan_non_pengajaran	18
24	2026_11_26_233334_create_verifikasi_honor_non_pengajaran_table	19
25	2026_11_27_072409_create_distribusi_sks_table	20
26	2026_11_29_144712_add_bruto_saat_verifikasi	21
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.roles (id_role, nama_role, created_at, updated_at) FROM stdin;
1	Super Admin	2026-11-16 05:59:30	2026-11-16 05:59:30
2	Pimpinan	2026-11-16 05:59:31	2026-11-16 05:59:31
3	Keuangan	2026-11-16 05:59:31	2026-11-16 05:59:31
4	Dosen	2026-11-16 05:59:31	2026-11-16 05:59:31
5	Admin Input	2026-11-16 05:59:31	2026-11-16 05:59:31
\.


--
-- Name: migrations_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.migrations_id_seq', 26, true);


--
-- Name: roles_id_role_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.roles_id_role_seq', 5, true);


--
-- PostgreSQL database dump complete
--

\unrestrict A87dFQTJa7ulMm20azsaUURVa6uhCMrCDujleEtSy6eChc79E5jRYrz46jCb9Bz

