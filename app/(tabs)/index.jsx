import React, { useState, useRef } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Image, Modal, Alert } from "react-native";
import RNPickerSelect from "react-native-picker-select";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';

// Asuntos iniciales
const asuntosIniciales = [
  { label: "Uber", value: "Uber" },
  { label: "Café", value: "Café" },
  { label: "Regalo mamá", value: "Regalo mamá" },
  { label: "Comida", value: "Comida" },
  { label: "Otro", value: "Otro" },
];

export default function HomeScreen() {
  const [counter, setCounter] = useState(0);
  const [inputValue, setInputValue] = useState("0.00");
  const [asunto, setAsunto] = useState(asuntosIniciales[0].value);
  const [asuntosFrecuentes, setAsuntosFrecuentes] = useState(asuntosIniciales);
  const [modalVisible, setModalVisible] = useState(false);
  const [nuevoAsunto, setNuevoAsunto] = useState("");
  const inputRef = useRef(null);

  // Función para abrir el modal de nuevo asunto
  const abrirModalNuevoAsunto = () => {
    setNuevoAsunto("");
    setModalVisible(true);
  };

  // Función para guardar el nuevo asunto
  const guardarNuevoAsunto = async () => {
    if (!nuevoAsunto.trim()) {
      Alert.alert("Error", "Por favor ingresa un asunto válido");
      return;
    }

    // Verificar si el asunto ya existe
    if (asuntosFrecuentes.some(item => item.value.toLowerCase() === nuevoAsunto.trim().toLowerCase())) {
      Alert.alert("Asunto existente", "Este asunto ya existe en la lista");
      return;
    }

    const nuevoAsuntoObj = {
      label: nuevoAsunto.trim(),
      value: nuevoAsunto.trim()
    };

    // Actualizar el estado local
    const nuevosAsuntos = [...asuntosFrecuentes, nuevoAsuntoObj];
    setAsuntosFrecuentes(nuevosAsuntos);
    setAsunto(nuevoAsuntoObj.value);

    // Guardar en AsyncStorage para persistencia
    try {
      await AsyncStorage.setItem('asuntosPersonalizados', JSON.stringify(nuevosAsuntos));
    } catch (error) {
      console.error("Error guardando asuntos:", error);
    }

    setModalVisible(false);
    setNuevoAsunto("");
  };

  // Cargar asuntos personalizados al iniciar
  React.useEffect(() => {
    const cargarAsuntosPersonalizados = async () => {
      try {
        const asuntosGuardados = await AsyncStorage.getItem('asuntosPersonalizados');
        if (asuntosGuardados) {
          setAsuntosFrecuentes(JSON.parse(asuntosGuardados));
        }
      } catch (error) {
        console.error("Error cargando asuntos:", error);
      }
    };

    cargarAsuntosPersonalizados();
  }, []);

  // Resto de tus funciones existentes (increment, decrement, handleInputChange, etc.)
  const increment = () => {
    const newCounter = counter + 10;
    setCounter(newCounter);
    setInputValue((newCounter / 100).toFixed(2));
  };

  const decrement = () => {
    const newCounter = Math.max(0, counter - 10);
    setCounter(newCounter);
    setInputValue((newCounter / 100).toFixed(2));
  };

  const handleInputChange = (text) => {
    const sanitized = text.replace(/[^0-9.]/g, "");
    setInputValue(sanitized);
    const value = parseFloat(sanitized);
    if (!isNaN(value) && value >= 0) {
      setCounter(Math.round(value * 100));
    }
  };

  const handleInputEndEditing = () => {
    const value = parseFloat(inputValue);
    if (!isNaN(value) && value >= 0) {
      setInputValue(value.toFixed(2));
      setCounter(Math.round(value * 100));
    } else {
      setInputValue("0.00");
      setCounter(0);
    }
  };

  const handleRegistrar = async () => {
    if (counter === 0 || !asunto) return;
    const registro = {
      cantidad: counter,
      asunto,
      fechaHora: new Date().toISOString(),
    };

    try {
      const registrosPrevios = await AsyncStorage.getItem('registros');
      const registros = registrosPrevios ? JSON.parse(registrosPrevios) : [];
      registros.push(registro);
      await AsyncStorage.setItem('registros', JSON.stringify(registros));
      console.log("Registro guardado:", registro);
    } catch (error) {
      console.error("Error guardando registro:", error);
    }

    setCounter(0);
    setInputValue("0.00");
  };

  return (
    <LinearGradient
      colors={['#232526', '#75f14eff']}
      style={styles.gradient}
    >
      <View style={styles.container}>
        {/* Encabezado superior */}
        <View style={styles.header}>
          <Image
            source={require("../../assets/images/icon.png")}
            style={styles.logo}
          />
          <Text style={styles.headerTitle}>Shield Wallet</Text>
          <Text style={styles.headerSubtitle}>Registra tus gastos diarios</Text>
        </View>

        {/* Input cantidad */}
        <View style={styles.inputRow}>
          <Text style={styles.currencySign}>$</Text>
          <TextInput
            ref={inputRef}
            style={styles.inputContador}
            value={inputValue}
            onChangeText={handleInputChange}
            onEndEditing={handleInputEndEditing}
            keyboardType="numeric"
            maxLength={10}
            textAlign="center"
            placeholder="0.00"
            placeholderTextColor="#b0bec5"
          />
        </View>

        {/* Desplegable de asunto y botón para agregar nuevo */}
        <View style={styles.pickerRow}>
          <View style={styles.pickerContainer}>
            <RNPickerSelect
              onValueChange={setAsunto}
              items={asuntosFrecuentes}
              value={asunto}
              style={{
                inputIOS: styles.picker,
                inputAndroid: styles.picker,
                placeholder: styles.pickerPlaceholder,
              }}
              placeholder={{ label: "Selecciona asunto...", value: null }}
            />
          </View>
          
          <TouchableOpacity
            style={styles.agregarButton}
            onPress={abrirModalNuevoAsunto}
            activeOpacity={0.8}
          >
            <Text style={styles.agregarButtonText}>+</Text>
          </TouchableOpacity>
        </View>

        {/* Modal para nuevo asunto */}
        <Modal
          animationType="slide"
          transparent={true}
          visible={modalVisible}
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Nuevo Asunto</Text>
              
              <TextInput
                style={styles.modalInput}
                value={nuevoAsunto}
                onChangeText={setNuevoAsunto}
                placeholder="Ingresa el nuevo asunto"
                placeholderTextColor="#999"
                maxLength={30}
                autoFocus={true}
              />
              
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.modalButton, styles.saveButton]}
                  onPress={guardarNuevoAsunto}
                >
                  <Text style={styles.saveButtonText}>Guardar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Resto de tu JSX existente */}
        <TouchableOpacity
          style={[
            styles.registrarButton,
            (counter === 0 || !asunto) && styles.disabledButton,
          ]}
          onPress={handleRegistrar}
          disabled={counter === 0 || !asunto}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={["#43e97b", "#0bab64"]}
            style={styles.registrarGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Text style={styles.registrarText}>Registrar gasto</Text>
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.circleButton, counter === 0 && styles.disabledButton]}
            onPress={decrement}
            disabled={counter === 0}
            activeOpacity={0.7}
          >
            <Text style={styles.circleButtonText}>−</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.circleButton}
            onPress={increment}
            activeOpacity={0.7}
          >
            <Text style={styles.circleButtonText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  // Tus estilos existentes...
  gradient: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  header: {
    width: "100%",
    alignItems: "center",
    marginBottom: 32,
    marginTop: 32,
  },
  logo: {
    width: 64,
    height: 64,
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#e3e6e7ff",
    letterSpacing: 1,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: "#b2b8beff",
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
    width: "100%",
    justifyContent: "center",
  },
  currencySign: {
    fontSize: 48,
    fontWeight: "bold",
    color: "#333",
    marginRight: 8,
  },
  inputContador: {
    fontSize: 48,
    fontWeight: "bold",
    color: "#333",
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    width: 170,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    textAlign: "center",
    borderWidth: 2,
    borderColor: "#2196F3",
  },
  // Nuevos estilos para la fila del picker y botón agregar
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    marginBottom: 24,
  },
  pickerContainer: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 16,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    borderWidth: 2,
    borderColor: "#2196F3",
    marginRight: 12,
  },
  agregarButton: {
    backgroundColor: "#2196F3",
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  agregarButtonText: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "bold",
  },
  // Estilos para el modal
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
    marginBottom: 16,
    textAlign: "center",
    color: "#333",
  },
  modalInput: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    marginBottom: 24,
    backgroundColor: "#f9f9f9",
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
  // Resto de tus estilos existentes...
  registrarButton: {
    width: "100%",
    borderRadius: 16,
    marginBottom: 32,
    overflow: "hidden",
    elevation: 4,
    shadowColor: "#2196F3",
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    backgroundColor: "#fff",
    borderWidth: 2,
    borderColor: "#2196F3",
    height: 68,
  },
  registrarGradient: {
    flex: 1,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  registrarText: {
    fontSize: 24,
    color: "#f1f3f5ff",
    fontWeight: "bold",
    letterSpacing: 1,
    textAlign: "center",
  },
  disabledButton: {
    opacity: 0.6,
  },
  buttonContainer: {
    flexDirection: "row",
    marginBottom: 24,
    justifyContent: "center",
    width: "100%",
  },
  circleButton: {
    backgroundColor: "#fff",
    borderColor: "#2196F3",
    borderWidth: 2,
    padding: 18,
    marginHorizontal: 16,
    borderRadius: 50,
    elevation: 3,
    minWidth: 64,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#2196F3",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  circleButtonText: {
    fontSize: 32,
    color: "#2196F3",
    fontWeight: "bold",
  },
});