# Release 0.1.0

**Publicada en npm:** https://www.npmjs.com/package/react-native-fictional-map/v/0.1.0

La versión 0.1.0 ya existe y no debe volver a publicarse. El flujo siguiente queda como referencia; para otra release hay que actualizar versión y tag.

Nombre: `react-native-fictional-map`. Autor: Gabriel Alarcon. Licencia: MIT.
Repositorio: https://github.com/Galarcon128/react-native-fictional-map
Tag preparado: `v0.1.0`, coincidente con la fuente de `FictionalMap.podspec`.

## Comprobaciones previas

1. Ejecutar `npm ci`, `npm run verify` y `node scripts/check-release.cjs`.
2. Revisar los jobs JavaScript, Android e iOS del workflow `Verify` en GitHub Actions. Un job iOS correcto verifica compilación, no los gestos o la apariencia en dispositivo.
3. Revisar `VALIDATION.md`. Probar iOS en Xcode antes de afirmar compatibilidad comprobada; si se publica sin esa validación, mantener explícita la condición experimental de iOS en README y changelog.
4. Ejecutar `npm pack --dry-run` y `npm pack`. Instalar el tarball en una app limpia y comprobar autolinking y Codegen. La demo, dependencias instaladas, pruebas, APK y builds nativos quedan fuera del paquete npm.
5. Confirmar que `0.1.0` no existe todavía en npm. La consulta previa del nombre devolvió 404; no equivale a reservarlo ni garantiza que siga disponible.
6. Revisar licencia, autor, changelog y alcance de compatibilidad. El paquete declara únicamente React Native 0.89.x; no ampliar el rango sin probar otras versiones.

## Publicación interactiva

En la raíz del repositorio, usando la cuenta npm propietaria y 2FA:

```bash
npm login
npm whoami
npm publish --dry-run --access public
```

El tag `v0.1.0` ya identifica la revisión preparada. Después de revisar el contenido, publicar esa misma revisión (con el directorio de trabajo limpio):

```bash
git fetch origin --tags
git switch --detach v0.1.0
npm ci
npm run verify
npm publish --access public
npm view react-native-fictional-map@0.1.0 version dist.tarball
```

No hay publicación automática. `prepublishOnly` verifica metadatos y ejecuta las comprobaciones JavaScript antes de `npm publish` desde la raíz. Publicar un tarball directamente no sustituye ese flujo de validación.

Tras publicar, actualizar README/changelog con la fecha y el estado real y crear la release de GitHub para `v0.1.0`. No volver a publicar un nombre/versión ya utilizado.
