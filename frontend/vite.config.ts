import react from '@vitejs/plugin-react'
import { build, defineConfig, type Plugin } from 'vite'

const licenseFile = 'licenses/packages.json'

function packageLicenses(): Plugin {
  return {
    name: 'package-licenses',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const file = bundle[licenseFile]
        if (file?.type !== 'asset') throw new Error('Missing package licenses')
        const packages = JSON.parse(file.source.toString())
        for (const pkg of packages) {
          if (pkg.name.startsWith('ketcher-') && pkg.version === '3.21.0') continue
          if (!pkg.text) throw new Error(`Check license for ${pkg.name}@${pkg.version}`)
        }
      },
    },
    // Vite emits the inventory only during a production build.
    configureServer(server) {
      server.middlewares.use('/' + licenseFile, async (_, response, next) => {
        try {
          const output = await build({ build: { write: false }, logLevel: 'error' })
          if (!('output' in output)) return next()
          const file = output.output.find(item => item.fileName === licenseFile)
          if (file?.type !== 'asset') return next()
          response.setHeader('Content-Type', 'application/json')
          response.end(file.source)
        } catch (error) {
          next(error)
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), packageLicenses()],
  resolve: { alias: { events: 'events/' } },
  server: { proxy: { '/api/molecules/quantum': 'http://localhost:8001', '/api': 'http://localhost:8000' } },
  build: {
    license: { fileName: licenseFile },
    rolldownOptions: {
      output: {
        strictExecutionOrder: true,
        codeSplitting: {
          groups: [
            { name: 'ketcher-standalone', test: /node_modules[\\/]ketcher-standalone[\\/]/, includeDependenciesRecursively: false },
          ],
        },
      },
    },
  },
})
