// CI for Jutsu Dojo. Runs the same checks as `npm run check`, plus the frontend build.
//
// Jenkins needs: Pipeline, Git, Docker Pipeline, JUnit, Timestamper and Workspace Cleanup plugins,
// and an agent with Docker. Create a Multibranch Pipeline job pointing at this repository.

pipeline {
  agent {
    docker {
      // Same major Node version as local development.
      image 'node:26-bookworm-slim'
      // Jenkins runs the container as its own user, which has no home dir — give npm a writable cache.
      args '-e HOME=/tmp -e npm_config_cache=/tmp/.npm'
    }
  }

  options {
    timeout(time: 20, unit: 'MINUTES')
    timestamps()
    disableConcurrentBuilds(abortPrevious: true)
    buildDiscarder(logRotator(numToKeepStr: '30', artifactNumToKeepStr: '5'))
  }

  environment {
    CI = 'true'
  }

  stages {
    stage('Install') {
      steps {
        sh 'node --version && npm --version'
        sh 'npm ci --no-audit --no-fund'
      }
    }

    stage('Static checks') {
      parallel {
        stage('Format') {
          steps { sh 'npm run format:check' }
        }
        stage('Lint') {
          steps { sh 'npm run lint' }
        }
        stage('Typecheck') {
          steps { sh 'npm run typecheck' }
        }
      }
    }

    stage('Test') {
      steps {
        sh 'npm run test:ci'
      }
      post {
        always {
          junit testResults: 'reports/junit.xml', allowEmptyResults: false
        }
      }
    }

    stage('Build') {
      steps {
        sh 'npm run build'
      }
      post {
        success {
          archiveArtifacts artifacts: 'frontend/dist/**', fingerprint: true
        }
      }
    }
  }

  post {
    always {
      cleanWs()
    }
  }
}
