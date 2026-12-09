pipeline {
    agent any

    options {
        // Un despliegue a la vez por job (test y prod sí pueden correr en paralelo)
        disableConcurrentBuilds()
    }

    environment {
        PROYECTO = 'balance'
        COMPOSE_FILE = 'docker-compose.yml'
    }

    stages {
        stage('Preparar') {
            steps {
                script {
                    // El entorno sale de la rama del job: test → balance-test, prod → balance-prod
                    def rama = (env.GIT_BRANCH ?: '').replaceFirst(/^origin\//, '')
                    if (!(rama in ['test', 'prod'])) {
                        error("Solo se despliegan las ramas test y prod (rama recibida: '${rama}')")
                    }
                    env.ENTORNO = rama
                    env.COMPOSE_PROJECT_NAME = "${env.PROYECTO}-${rama}"
                    echo "Desplegando ${env.PROYECTO} en ${rama} (proyecto compose: ${env.COMPOSE_PROJECT_NAME})"
                }
            }
        }

        stage('Despliegue') {
            environment {
                // Credencial de Jenkins de tipo "Secret file": balance-test o balance-prod (ver .env.example)
                ENV_FILE = credentials("balance-${env.ENTORNO}")
            }
            stages {
                stage('Validar credencial') {
                    steps {
                        // Evita desplegar el entorno equivocado si la credencial tiene el .env de otro
                        sh '''
                            set +x
                            ENTORNO_CREDENCIAL=$(grep -E '^ENV_ENTORNO=' "${ENV_FILE}" | cut -d= -f2 | tr -d '[:space:]')
                            if [ "${ENTORNO_CREDENCIAL}" != "${ENTORNO}" ]; then
                                echo "La credencial balance-${ENTORNO} tiene ENV_ENTORNO=${ENTORNO_CREDENCIAL}; se esperaba ${ENTORNO}. Revisa el .env subido."
                                exit 1
                            fi
                            echo "Credencial balance-${ENTORNO} correcta"
                        '''
                    }
                }
                stage('Detener servicios') {
                    steps {
                        echo 'Deteniendo contenedores...'
                        sh '''
                            docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} down
                        '''
                    }
                }
                stage('Eliminar imagenes') {
                    steps {
                        echo 'Eliminando imagenes anteriores...'
                        // Solo las imágenes de este proyecto y entorno (balance-*:<entorno>)
                        sh '''
                            IMAGES=$(docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} config --images | grep '^balance-' | sort -u)
                            for IMAGE in $IMAGES; do
                                echo "Eliminando imagen: $IMAGE"
                                docker rmi "$IMAGE" || true
                            done
                        '''
                    }
                }
                stage('Preparar base de datos') {
                    steps {
                        echo 'Preparando usuario y schema en la Postgres de integradora...'
                        // set +x: la contraseña del proyecto no debe aparecer en el log
                        sh '''
                            set +x
                            set -a; . "${ENV_FILE}"; set +a
                            sh infra/integradora/postgres/preparar-esquema.sh
                        '''
                    }
                }
                stage('Construir proyecto') {
                    steps {
                        echo 'Construyendo nuevas imagenes...'
                        // Una imagen a la vez y un proyecto a la vez: el servidor tiene poca memoria.
                        // El candado es compartido por todos los jobs de integradora (test y prod de cada proyecto).
                        sh '''
                            echo "Esperando turno para construir (candado de integradora)..."
                            flock -w 3600 /var/lib/jenkins/integradora-build.lock sh -c '
                                set -e
                                docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} build --no-cache balance-backend
                                docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} build --no-cache balance-frontend
                                docker image prune -f || echo "Limpieza de imagenes omitida"
                            '
                        '''
                    }
                }
                stage('Levantar servicios') {
                    steps {
                        echo 'Levantando servicios...'
                        sh '''
                            docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} up -d
                        '''
                    }
                }
                stage('Verificar') {
                    steps {
                        echo 'Esperando a que la app y la API respondan por la URL publica...'
                        // El backend aplica migraciones y seed antes de escuchar: hasta 2 minutos
                        sh '''
                            set +x
                            set -a; . "${ENV_FILE}"; set +a
                            URL="${ENV_FRONTEND_ORIGIN:-https://dsanchezz.duckdns.org}${ENV_BASE_HREF}"
                            for i in $(seq 1 24); do
                                if curl -fsS -o /dev/null "${URL}" && curl -fsS -o /dev/null "${URL}api/docs"; then
                                    echo "Disponible en ${URL}"
                                    docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} ps
                                    exit 0
                                fi
                                sleep 5
                            done
                            echo "La app no respondio a tiempo en ${URL}"
                            docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} logs --tail=80 balance-backend
                            exit 1
                        '''
                    }
                }
            }
        }
    }

    post {
        success {
            echo "Construcción del proyecto finalizada con éxito (${env.ENTORNO})"
        }
        failure {
            echo 'Error durante la construcción del proyecto'
        }
    }
}
