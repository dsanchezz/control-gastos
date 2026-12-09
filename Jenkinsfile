pipeline {
    agent any

    environment {
        COMPOSE_PROJECT_NAME = 'balance'
        COMPOSE_FILE = 'docker-compose.yml'
        // Credencial de Jenkins de tipo "Secret file" con el .env de producción (ver .env.example)
        ENV_FILE = credentials('balance-env')
    }

    stages {
        stage('Detener servicios') {
            steps {
                echo 'Deteniendo contenedores...'
                // Sin -v: el volumen de Postgres (los datos) se conserva entre despliegues
                sh '''
                    docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} down
                '''
            }
        }
        stage('Eliminar imagenes') {
            steps {
                echo 'Eliminando imagenes anteriores...'
                // Solo las imágenes propias (balance-*); la de Postgres se conserva
                sh '''
                    IMAGES=$(docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} config --images | grep '^balance-' | sort -u)
                    for IMAGE in $IMAGES; do
                        echo "Eliminando imagen: $IMAGE"
                        docker rmi "$IMAGE" || true
                    done
                '''
            }
        }
        stage('Construir proyecto') {
            steps {
                echo 'Construyendo nuevas imagenes...'
                sh '''
                    docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} build --no-cache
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
                echo 'Esperando a que la API responda...'
                // El backend aplica migraciones y seed antes de escuchar: se le dan hasta 2 minutos
                sh '''
                    for i in $(seq 1 24); do
                        if docker exec balance-cliente wget -q -O /dev/null http://balance-backend:3000/api/docs; then
                            echo "API disponible"
                            docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} ps
                            exit 0
                        fi
                        sleep 5
                    done
                    echo "La API no respondió a tiempo"
                    docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} logs --tail=80 balance-backend
                    exit 1
                '''
            }
        }
    }

    post {
        success {
            echo 'Construcción del proyecto finalizada con éxito'
        }
        failure {
            echo 'Error durante la construcción del proyecto'
        }
    }
}
