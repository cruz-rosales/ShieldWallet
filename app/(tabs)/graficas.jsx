import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, ScrollView, Modal } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BarChart } from "react-native-chart-kit";
import { useFocusEffect } from "@react-navigation/native";
import DateTimePickerModal from "react-native-modal-datetime-picker";

const screenWidth = Dimensions.get("window").width;
const agrupaciones = ["día", "mes", "año"];

function filtrarRegistrosPorFecha(registros, fecha, modo) {
  if (modo === "día") {
    return registros.filter(r => r.fechaHora.slice(0, 10) === fecha);
  }
  if (modo === "mes") {
    return registros.filter(r => r.fechaHora.slice(0, 7) === fecha.slice(0, 7));
  }
  if (modo === "año") {
    return registros.filter(r => r.fechaHora.slice(0, 4) === fecha.slice(0, 4));
  }
  return [];
}

function obtenerFechasUnicas(registros, modo) {
  const fechas = new Set();
  registros.forEach(r => {
    if (modo === "día") fechas.add(r.fechaHora.slice(0, 10));
    if (modo === "mes") fechas.add(r.fechaHora.slice(0, 7));
    if (modo === "año") fechas.add(r.fechaHora.slice(0, 4));
  });
  return Array.from(fechas).sort((a, b) => a.localeCompare(b)); // Cambiado para orden ascendente
}

function agruparPorAsunto(registros, categoriasFiltradas = []) {
  const grupos = {};
  registros.forEach(r => {
    if (categoriasFiltradas.length > 0 && !categoriasFiltradas.includes(r.asunto)) {
      return; // Saltar si la categoría está filtrada
    }
    if (!grupos[r.asunto]) grupos[r.asunto] = 0;
    grupos[r.asunto] += r.cantidad;
  });
  return Object.entries(grupos).map(([asunto, cantidad]) => ({
    asunto,
    cantidad: cantidad / 100,
  }));
}

function obtenerTodasLasCategorias(registros) {
  const categorias = new Set();
  registros.forEach(r => categorias.add(r.asunto));
  return Array.from(categorias).sort();
}

export default function GraficasScreen() {
  const [registros, setRegistros] = useState([]);
  const [modo, setModo] = useState("día");
  const [fechas, setFechas] = useState([]);
  const [fechaActual, setFechaActual] = useState("");
  const [datosGrafica, setDatosGrafica] = useState([]);
  const [isCalendarVisible, setCalendarVisible] = useState(false);
  const [modalFiltrosVisible, setModalFiltrosVisible] = useState(false);
  const [categoriasDisponibles, setCategoriasDisponibles] = useState([]);
  const [categoriasSeleccionadas, setCategoriasSeleccionadas] = useState([]);

  // Recarga los registros cada vez que la pestaña se enfoca
  useFocusEffect(
    React.useCallback(() => {
      const cargarRegistros = async () => {
        const registrosPrevios = await AsyncStorage.getItem("registros");
        const registros = registrosPrevios ? JSON.parse(registrosPrevios) : [];
        setRegistros(registros);
        
        // Cargar también los asuntos personalizados
        const asuntosPersonalizados = await AsyncStorage.getItem('asuntosPersonalizados');
        let todasCategorias = obtenerTodasLasCategorias(registros);
        
        // Si hay asuntos personalizados, combinarlos con las categorías existentes
        if (asuntosPersonalizados) {
          const asuntosPersonalizadosArray = JSON.parse(asuntosPersonalizados);
          asuntosPersonalizadosArray.forEach(asunto => {
            todasCategorias.push(asunto.value);
          });
          // Eliminar duplicados
          todasCategorias = [...new Set(todasCategorias)].sort();
        }
        
        setCategoriasDisponibles(todasCategorias);
        setCategoriasSeleccionadas(todasCategorias); // Por defecto, todas seleccionadas
        
        const fechasUnicas = obtenerFechasUnicas(registros, modo);
        setFechas(fechasUnicas);
        setFechaActual(fechasUnicas[fechasUnicas.length - 1] || ""); // Cambiado para mostrar la fecha más reciente
      };
      cargarRegistros();
    }, [modo])
  );

  React.useEffect(() => {
    const fechasUnicas = obtenerFechasUnicas(registros, modo);
    setFechas(fechasUnicas);
    
    // Si no hay fecha actual o no está en las fechas disponibles, establecer la más reciente
    if (!fechaActual || !fechasUnicas.includes(fechaActual)) {
      setFechaActual(fechasUnicas[fechasUnicas.length - 1] || "");
    }
    
    const filtrados = filtrarRegistrosPorFecha(registros, fechaActual, modo);
    setDatosGrafica(agruparPorAsunto(filtrados, categoriasSeleccionadas));
  }, [registros, modo, fechaActual, categoriasSeleccionadas]);

  // COMPORTAMIENTO INVERTIDO para la navegación de fechas
  const avanzarFecha = (dir) => {
    const idx = fechas.indexOf(fechaActual);
    const nuevoIdx = idx + dir;
    if (nuevoIdx >= 0 && nuevoIdx < fechas.length) {
      setFechaActual(fechas[nuevoIdx]);
    }
  };

  const abrirCalendario = () => setCalendarVisible(true);
  const cerrarCalendario = () => setCalendarVisible(false);

  const handleFechaSeleccionada = (date) => {
    const seleccion = modo === "día"
      ? date.toISOString().slice(0, 10)
      : modo === "mes"
        ? date.toISOString().slice(0, 7)
        : date.toISOString().slice(0, 4);
    if (fechas.includes(seleccion)) {
      setFechaActual(seleccion);
    }
    cerrarCalendario();
  };

  // Funciones para el filtro de categorías
  const toggleCategoria = (categoria) => {
    if (categoriasSeleccionadas.includes(categoria)) {
      setCategoriasSeleccionadas(categoriasSeleccionadas.filter(c => c !== categoria));
    } else {
      setCategoriasSeleccionadas([...categoriasSeleccionadas, categoria]);
    }
  };

  const seleccionarTodas = () => {
    setCategoriasSeleccionadas([...categoriasDisponibles]);
  };

  const deseleccionarTodas = () => {
    setCategoriasSeleccionadas([]);
  };

  // Prepara los datos para react-native-chart-kit
  const chartData = {
    labels: datosGrafica.map(d => d.asunto),
    datasets: [
      {
        data: datosGrafica.map(d => d.cantidad),
      },
    ],
  };

  return (
    <View style={styles.container}>
      {/* Botón de agrupación */}
      <View style={styles.topBar}>
        {agrupaciones.map(opcion => (
          <TouchableOpacity
            key={opcion}
            style={[
              styles.agrupacionButton,
              modo === opcion && styles.agrupacionButtonActive,
            ]}
            onPress={() => setModo(opcion)}
          >
            <Text style={[
              styles.agrupacionText,
              modo === opcion && styles.agrupacionTextActive,
            ]}>{opcion.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
        {/* Botón para filtrar asuntos */}
        <TouchableOpacity
          style={styles.filtroButton}
          onPress={() => setModalFiltrosVisible(true)}
        >
          <Text style={styles.filtroButtonText}>Filtrar</Text>
        </TouchableOpacity>
      </View>

      {/* Gráfica */}
      <View style={styles.chartContainer}>
        {datosGrafica.length > 0 ? (
          <ScrollView horizontal contentContainerStyle={{ alignItems: "center" }}>
            <BarChart
              data={chartData}
              width={Math.max(screenWidth, datosGrafica.length * 80)}
              height={320}
              yAxisLabel="$"
              chartConfig={{
                backgroundColor: "#f5f5f5",
                backgroundGradientFrom: "#f5f5f5",
                backgroundGradientTo: "#f5f5f5",
                decimalPlaces: 2,
                color: (opacity = 1) => `rgba(33, 150, 243, ${opacity})`,
                labelColor: (opacity = 1) => `rgba(51, 51, 51, ${opacity})`,
                style: { borderRadius: 16 },
                propsForBackgroundLines: { stroke: "#e0e0e0" },
              }}
              style={{
                marginVertical: 8,
                borderRadius: 16,
              }}
              fromZero
              showValuesOnTopOfBars
            />
          </ScrollView>
        ) : (
          <Text style={styles.emptyText}>
            {categoriasSeleccionadas.length === 0 
              ? "No hay categorías seleccionadas." 
              : "No hay datos para esta fecha."
            }
          </Text>
        )}
      </View>

      {/* Navegación de fechas */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[
            styles.navButton,
            fechas.indexOf(fechaActual) <= 0 && styles.navButtonDisabled
          ]}
          onPress={() => avanzarFecha(-1)}
          disabled={fechas.indexOf(fechaActual) <= 0}
        >
          <Text style={styles.navButtonText}>{"<"}</Text>
        </TouchableOpacity>
        
        <TouchableOpacity onPress={abrirCalendario}>
          <Text style={styles.fechaText}>
            {fechaActual || "Sin registros"}
          </Text>
        </TouchableOpacity>
        
        <DateTimePickerModal
          isVisible={isCalendarVisible}
          mode="date"
          onConfirm={handleFechaSeleccionada}
          onCancel={cerrarCalendario}
        />
        
        <TouchableOpacity
          style={[
            styles.navButton,
            fechas.indexOf(fechaActual) >= fechas.length - 1 && styles.navButtonDisabled
          ]}
          onPress={() => avanzarFecha(1)}
          disabled={fechas.indexOf(fechaActual) >= fechas.length - 1}
        >
          <Text style={styles.navButtonText}>{">"}</Text>
        </TouchableOpacity>
      </View>

      {/* Modal para filtrar categorías */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalFiltrosVisible}
        onRequestClose={() => setModalFiltrosVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Filtrar Asuntos</Text>
            
            <View style={styles.modalButtonsRow}>
              <TouchableOpacity style={styles.modalActionButton} onPress={seleccionarTodas}>
                <Text style={styles.modalActionButtonText}>Seleccionar Todas</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalActionButton} onPress={deseleccionarTodas}>
                <Text style={styles.modalActionButtonText}>Deseleccionar Todas</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.categoriasList}>
              {categoriasDisponibles.map(categoria => (
                <TouchableOpacity
                  key={categoria}
                  style={[
                    styles.categoriaItem,
                    categoriasSeleccionadas.includes(categoria) && styles.categoriaItemSelected
                  ]}
                  onPress={() => toggleCategoria(categoria)}
                >
                  <Text style={[
                    styles.categoriaText,
                    categoriasSeleccionadas.includes(categoria) && styles.categoriaTextSelected
                  ]}>
                    {categoria}
                  </Text>
                  <View style={[
                    styles.checkbox,
                    categoriasSeleccionadas.includes(categoria) && styles.checkboxSelected
                  ]}>
                    {categoriasSeleccionadas.includes(categoria) && (
                      <Text style={styles.checkmark}>✓</Text>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
            
            <TouchableOpacity
              style={styles.cerrarButton}
              onPress={() => setModalFiltrosVisible(false)}
            >
              <Text style={styles.cerrarButtonText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f7fa",
    paddingTop: 50, // Aumentado para respetar la barra de estado
    paddingHorizontal: 8,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    marginTop: 8,
    flexWrap: "wrap",
  },
  agrupacionButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginHorizontal: 4,
    borderRadius: 20,
    backgroundColor: "#e0e0e0",
    elevation: 1,
  },
  agrupacionButtonActive: {
    backgroundColor: "#2196F3",
    elevation: 2,
  },
  agrupacionText: {
    fontSize: 14,
    color: "#333",
    fontWeight: "bold",
    letterSpacing: 1,
  },
  agrupacionTextActive: {
    color: "#fff",
  },
  filtroButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginHorizontal: 4,
    borderRadius: 20,
    backgroundColor: "#FF9800",
    elevation: 1,
  },
  filtroButtonText: {
    fontSize: 14,
    color: "#fff",
    fontWeight: "bold",
  },
  chartContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    color: "#888",
    marginTop: 40,
    textAlign: "center",
    fontStyle: "italic",
  },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    marginTop: 8,
  },
  navButton: {
    padding: 12,
    marginHorizontal: 18,
    borderRadius: 30,
    backgroundColor: "#e0e0e0",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 48,
    elevation: 1,
  },
  navButtonDisabled: {
    backgroundColor: "#cccccc",
  },
  navButtonText: {
    fontSize: 28,
    color: "#2196F3",
    fontWeight: "bold",
  },
  fechaText: {
    fontSize: 20,
    color: "#333",
    fontWeight: "bold",
    minWidth: 120,
    textAlign: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: "#fff",
    borderRadius: 10,
    elevation: 1,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  // Estilos para el modal de filtros
  modalContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    paddingHorizontal: 20,
  },
  modalContent: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 24,
    width: "100%",
    maxWidth: 350,
    maxHeight: "80%",
    elevation: 5,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 16,
    textAlign: "center",
    color: "#333",
  },
  modalButtonsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  modalActionButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: "#f0f0f0",
    alignItems: "center",
    marginHorizontal: 4,
  },
  modalActionButtonText: {
    fontSize: 12,
    color: "#333",
    fontWeight: "bold",
  },
  categoriasList: {
    maxHeight: 300,
    marginBottom: 16,
  },
  categoriaItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  categoriaItemSelected: {
    backgroundColor: "#e3f2fd",
  },
  categoriaText: {
    fontSize: 16,
    color: "#333",
    flex: 1,
  },
  categoriaTextSelected: {
    color: "#2196F3",
    fontWeight: "bold",
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: "#ccc",
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxSelected: {
    backgroundColor: "#2196F3",
    borderColor: "#2196F3",
  },
  checkmark: {
    color: "white",
    fontWeight: "bold",
    fontSize: 14,
  },
  cerrarButton: {
    backgroundColor: "#2196F3",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  cerrarButtonText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 16,
  },
});