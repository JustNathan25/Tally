const path = require('node:path');
const fs = require('node:fs');
const { rcedit } = require('rcedit');
const pkg = require('../package.json');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const exePath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const iconPath = path.resolve(__dirname, '../build/icon.ico');

  if (!fs.existsSync(exePath) || !fs.existsSync(iconPath)) {
    console.warn('afterPack: skipping rcedit (missing exe or icon)');
    return;
  }

  console.log(`  • embedding 2D bird icon into ${path.basename(exePath)} via rcedit`);
  await rcedit(exePath, {
    icon: iconPath,
    'file-version': pkg.version,
    'product-version': pkg.version,
    'version-string': {
      ProductName: 'Tally',
      FileDescription: 'Tally — Personal Task Tracker',
      CompanyName: 'Tally',
      OriginalFilename: 'Tally.exe',
      InternalName: 'Tally',
    },
  });
};
