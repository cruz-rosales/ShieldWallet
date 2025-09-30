import React, { useState } from "react";
import { 
  View, 
  Text, 
  SectionList, 
  StyleSheet, 
  TouchableOpacity, 
  Modal,
  TextInput,
  Alert
} from "react-native";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from "@react-navigation/native";
import RNPickerSelect from "react-native-picker-select";

function agruparPorFecha(registros) {
  const grupos = {};
  registros.forEach(registro => {
    const fecha = registro.fechaHora.slice(0, 10); // YYYY-MM-DD
    if (!grupos[fecha]) grupos[fecha] = [];
    grupos[fecha].push(registro);
  });
  return Object.keys(grupos)
    .sort((a, b) => b.localeCompare(a)) // fechas descendente
    .map(fecha => ({
      title: fecha,
      data: grupos[fecha]
    }));
}

export default function HistorialScreen() {
  const [sections, setSections] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [editCantidad, setEditCantidad] = useState("");
  const [editAsunto, setEditAsunto] = useState("");
  const [asuntosDisponibles, setAsuntosDisponibles] = useState([]);

  // Cargar registros y asuntos disponibles
  const cargarDatos = async () => {
    const registrosPrevios = await AsyncStorage.getItem('registros');
    const registros = registrosPrevios ? JSON.parse(registrosPrevios) : [];
    setSections(agruparPorFecha(registros));

    // Cargar asuntos disponibles - CORREGIDO
    const asuntosPersonalizados = await AsyncStorage.getItem('asuntosPersonalizados');
    
    // Asuntos iniciales por defecto
    const asuntosIniciales = [
      { label: "Uber", value: "Uber" },
      { label: "Café", value: "Café" },
      { label: "Regalo mamá", value: "Regalo mamá" },
      { label: "Comida", value: "Comida" },
      { label: "Otro", value: "Otro" },
    ];
    
    let todosAsuntos = [...asuntosIniciales];
    
    // Si hay asuntos personalizados, agregarlos
    if (asuntosPersonalizados) {
      try {
        const asuntosPersonalizadosArray = JSON.parse(asuntosPersonalizados);
        // Filtrar para evitar duplicados
        asuntosPersonalizadosArray.forEach(asuntoPersonalizado => {
          if (!todosAsuntos.some(asunto => asunto.value === asuntoPersonalizado.value)) {
            todosAsuntos.push(asuntoPersonalizado);
          }
        });
      } catch (error) {
        console.error("Error parsing asuntos personalizados:", error);
      }
    }
    
    setAsuntosDisponibles(todosAsuntos);
  };

  useFocusEffect(
    React.useCallback(() => {
      cargarDatos();
    }, [])
  );

  // Abrir modal para editar
  const abrirEdicion = (item) => {
    setEditingItem(item);
    setEditCantidad((item.cantidad / 100).toFixed(2));
    setEditAsunto(item.asunto);
    setModalVisible(true);
  };

  // Eliminar registro
  const eliminarRegistro = (item) => {
    Alert.alert(
      "Eliminar Registro",
      `¿Estás seguro de que quieres eliminar este registro de ${item.asunto} por $${(item.cantidad / 100).toFixed(2)}?`,
      [
        { text: "Cancelar", style: "cancel" },
        { 
          text: "Eliminar", 
          style: "destructive",
          onPress: async () => {
            try {
              const registrosPrevios = await AsyncStorage.getItem('registros');
              const registros = registrosPrevios ? JSON.parse(registrosPrevios) : [];
              const nuevosRegistros = registros.filter(r => 
                !(r.fechaHora === item.fechaHora && 
                  r.cantidad === item.cantidad && 
                  r.asunto === item.asunto)
              );
              await AsyncStorage.setItem('registros', JSON.stringify(nuevosRegistros));
              cargarDatos(); // Recargar datos
            } catch (error) {
              console.error("Error eliminando registro:", error);
              Alert.alert("Error", "No se pudo eliminar el registro");
            }
          }
        }
      ]
    );
  };

  // Guardar cambios
  const guardarCambios = async () => {
    if (!editCantidad || !editAsunto) {
      Alert.alert("Error", "Por favor completa todos los campos");
      return;
    }

    const cantidadCentavos = Math.round(parseFloat(editCantidad) * 100);
    if (isNaN(cantidadCentavos) || cantidadCentavos < 0) {
      Alert.alert("Error", "Por favor ingresa una cantidad válida");
      return;
    }

    try {
      const registrosPrevios = await AsyncStorage.getItem('registros');
      const registros = registrosPrevios ? JSON.parse(registrosPrevios) : [];
      
      // Encontrar y actualizar el registro - CORREGIDO
      const registroIndex = registros.findIndex(r => 
        r.fechaHora === editingItem.fechaHora && 
        r.cantidad === editingItem.cantidad && 
        r.asunto === editingItem.asunto
      );

      if (registroIndex !== -1) {
        registros[registroIndex] = {
          ...registros[registroIndex],
          cantidad: cantidadCentavos,
          asunto: editAsunto
        };
        
        await AsyncStorage.setItem('registros', JSON.stringify(registros));
        setModalVisible(false);
        cargarDatos(); // Recargar datos
      }
    } catch (error) {
      console.error("Error actualizando registro:", error);
      Alert.alert("Error", "No se pudo actualizar el registro");
    }
  };

  // Cancelar edición
  const cancelarEdicion = () => {
    setModalVisible(false);
    setEditingItem(null);
    setEditCantidad("");
    setEditAsunto("");
  };

  return (
    <View style={styles.container}>
      <SectionList
        sections={sections}
        keyExtractor={(item, index) => item.fechaHora + index + item.cantidad + item.asunto}
        renderSectionHeader={({ section: { title } }) => (
          <Text style={styles.sectionHeader}>{title}</Text>
        )}
        renderItem={({ item }) => (
          <TouchableOpacity 
            style={styles.itemContainer}
            onPress={() => abrirEdicion(item)}
            onLongPress={() => eliminarRegistro(item)}
            delayLongPress={500}
          >
            <View style={styles.itemContent}>
              <View style={styles.textContainer}>
                <Text style={styles.cantidad}>${(item.cantidad / 100).toFixed(2)}</Text>
                <Text style={styles.asunto}>{item.asunto}</Text>
              </View>
              <View style={styles.actionsContainer}>
                <TouchableOpacity 
                  style={styles.editButton}
                  onPress={() => abrirEdicion(item)}
                >
                  <Text style={styles.editButtonText}>✏️</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.deleteButton}
                  onPress={() => eliminarRegistro(item)}
                >
                  <Text style={styles.deleteButtonText}>🗑️</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No hay registros aún.</Text>
        }
      />

      {/* Modal de edición */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={cancelarEdicion}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Editar Registro</Text>
            
            <Text style={styles.modalLabel}>Cantidad ($)</Text>
            <TextInput
              style={styles.input}
              value={editCantidad}
              onChangeText={setEditCantidad}
              keyboardType="numeric"
              placeholder="0.00"
              placeholderTextColor="#999"
            />
            
            <Text style={styles.modalLabel}>Asunto</Text>
            <View style={styles.pickerContainer}>
              <RNPickerSelect
                onValueChange={setEditAsunto}
                items={asuntosDisponibles}
                value={editAsunto}
                style={pickerSelectStyles}
                placeholder={{ label: "Selecciona un asunto...", value: null }}
                useNativeAndroidPickerStyle={false}
              />
            </View>

            <Text style={styles.modalInfo}>
              Fecha original: {editingItem?.fechaHora ? editingItem.fechaHora.slice(0, 10) : ''}
            </Text>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={cancelarEdicion}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={guardarCambios}
              >
                <Text style={styles.saveButtonText}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 24,
    backgroundColor: "#f5f7fa",
  },
  sectionHeader: {
    fontSize: 20,
    fontWeight: "bold",
    backgroundColor: "#e3f2fd",
    paddingVertical: 8,
    paddingHorizontal: 20,
    marginTop: 16,
    borderRadius: 10,
    marginHorizontal: 16,
    color: "#2196F3",
    letterSpacing: 1,
    elevation: 1,
  },
  itemContainer: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  itemContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  textContainer: {
    flex: 1,
  },
  cantidad: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#2196F3",
    marginBottom: 4,
  },
  asunto: {
    fontSize: 16,
    color: "#555",
    marginTop: 2,
    fontStyle: "italic",
  },
  actionsContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  editButton: {
    padding: 8,
    marginLeft: 8,
    borderRadius: 8,
    backgroundColor: "#e3f2fd",
  },
  editButtonText: {
    fontSize: 18,
  },
  deleteButton: {
    padding: 8,
    marginLeft: 8,
    borderRadius: 8,
    backgroundColor: "#ffebee",
  },
  deleteButtonText: {
    fontSize: 18,
  },
  emptyText: {
    textAlign: "center",
    marginTop: 48,
    color: "#888",
    fontSize: 18,
    fontStyle: "italic",
  },
  // Estilos del modal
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
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 20,
    textAlign: "center",
    color: "#333",
  },
  modalLabel: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 8,
    color: "#333",
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    marginBottom: 20,
    backgroundColor: "#f9f9f9",
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    marginBottom: 20,
    backgroundColor: "#f9f9f9",
    overflow: 'hidden',
  },
  modalInfo: {
    fontSize: 14,
    color: "#666",
    marginBottom: 20,
    fontStyle: "italic",
    textAlign: "center",
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginHorizontal: 6,
  },
  cancelButton: {
    backgroundColor: "#f5f5f5",
    borderWidth: 1,
    borderColor: "#ddd",
  },
  saveButton: {
    backgroundColor: "#2196F3",
  },
  cancelButtonText: {
    color: "#666",
    fontWeight: "bold",
    fontSize: 16,
  },
  saveButtonText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 16,
  },
});

// Estilos específicos para RNPickerSelect
const pickerSelectStyles = StyleSheet.create({
  inputIOS: {
    fontSize: 16,
    paddingVertical: 16,
    paddingHorizontal: 12,
    color: "black",
    backgroundColor: "#f9f9f9",
  },
  inputAndroid: {
    fontSize: 16,
    paddingVertical: 16,
    paddingHorizontal: 12,
    color: "black",
    backgroundColor: "#f9f9f9",
  },
});