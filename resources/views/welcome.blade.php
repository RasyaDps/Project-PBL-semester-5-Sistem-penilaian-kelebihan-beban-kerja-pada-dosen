<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Integrasia</title>
    @viteReactRefresh
    @vite('resources/js/src/main.jsx')
</head>
<body>
    <div id="root"></div>
</body>
</html>