import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  Modal,
  Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useMutation } from '@tanstack/react-query';
import {
  CameraIcon,
  ExclamationTriangleIcon,
  DocumentTextIcon,
  CheckCircleIcon,
  XMarkIcon,
  PhotoIcon,
} from 'react-native-heroicons/outline';
import * as ImageManipulator from 'expo-image-manipulator';
import { api } from '../services/api';
import { useOfflineStore } from '../store/offlineStore';
import { Incident } from '@securitify/shared-types';

const INCIDENT_TYPES = [
  { id: 'theft', label: 'Theft', icon: '🔒', color: '#EF4444' },
  { id: 'vandalism', label: 'Vandalism', icon: '🎨', color: '#F59E0B' },
  { id: 'assault', label: 'Assault', icon: '⚠️', color: '#DC2626' },
  { id: 'suspicious', label: 'Suspicious Activity', icon: '👁️', color: '#8B5CF6' },
  { id: 'accident', label: 'Accident', icon: '🚗', color: '#3B82F6' },
  { id: 'other', label: 'Other', icon: '📋', color: '#64748B' },
] as const;

const SEVERITY_LEVELS = [
  { id: 'low', label: 'Low', color: '#22C55E' },
  { id: 'medium', label: 'Medium', color: '#F59E0B' },
  { id: 'high', label: 'High', color: '#F97316' },
  { id: 'critical', label: 'Critical', color: '#EF4444' },
] as const;

export default function IncidentReporter() {
  const navigation = useNavigation();
  const [permission, requestPermission] = useCameraPermissions();
  const [selectedType, setSelectedType] = useState<typeof INCIDENT_TYPES[number]['id'] | null>(null);
  const [selectedSeverity, setSelectedSeverity] = useState<typeof SEVERITY_LEVELS[number]['id'] | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const cameraRef = useRef<CameraView>(null);
  const { addOperation, isOnline } = useOfflineStore();

  // Photo capture handler
  const takePhoto = async () => {
    if (!cameraRef.current) return;

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: true,
      });

      if (photo) {
        // Compress and resize image
        const manipulated = await ImageManipulator.manipulateAsync(
          photo.uri,
          [{ resize: { width: 1024 } }],
          { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
        );

        setPhotos((prev) => [...prev, manipulated.uri]);
        setIsCameraOpen(false);
      }
    } catch (error) {
      console.error('Failed to take photo:', error);
      Alert.alert('Error', 'Failed to capture photo. Please try again.');
    }
  };

  // Remove photo
  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  // Submit incident
  const submitIncident = async () => {
    if (!selectedType || !selectedSeverity || !title.trim()) {
      Alert.alert('Missing Information', 'Please fill in all required fields.');
      return;
    }

    setIsSubmitting(true);

    try {
      const incidentData = {
        type: selectedType as Incident['type'],
        severity: selectedSeverity as Incident['severity'],
        title: title.trim(),
        description: description.trim(),
        photos,
      };

      if (isOnline) {
        await api.createIncident(incidentData);
        Alert.alert('Success', 'Incident reported successfully!', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        // Add to offline queue
        addOperation({
          type: 'incident',
          payload: incidentData,
          maxRetries: 3,
        });
        Alert.alert('Saved Offline', 'Your incident will be submitted when you reconnect.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      }
    } catch (error) {
      console.error('Failed to submit incident:', error);
      Alert.alert('Error', 'Failed to submit incident. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Request camera permission
  useEffect(() => {
    if (!permission?.granted) {
      requestPermission();
    }
  }, [permission]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Report Incident</Text>
        <Text style={styles.subtitle}>Describe what happened</Text>
      </View>

      {/* Incident Type Selection */}
      <Text style={styles.label}>Incident Type *</Text>
      <View style={styles.typeGrid}>
        {INCIDENT_TYPES.map((type) => (
          <TouchableOpacity
            key={type.id}
            style={[
              styles.typeButton,
              selectedType === type.id && { borderColor: type.color, backgroundColor: `${type.color}20` },
            ]}
            onPress={() => setSelectedType(type.id)}
          >
            <Text style={styles.typeIcon}>{type.icon}</Text>
            <Text
              style={[
                styles.typeLabel,
                selectedType === type.id && { color: type.color },
              ]}
            >
              {type.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Severity Selection */}
      <Text style={styles.label}>Severity *</Text>
      <View style={styles.severityContainer}>
        {SEVERITY_LEVELS.map((severity) => (
          <TouchableOpacity
            key={severity.id}
            style={[
              styles.severityButton,
              selectedSeverity === severity.id && { backgroundColor: `${severity.color}30`, borderColor: severity.color },
            ]}
            onPress={() => setSelectedSeverity(severity.id)}
          >
            <View style={[styles.severityDot, { backgroundColor: severity.color }]} />
            <Text
              style={[
                styles.severityLabel,
                selectedSeverity === severity.id && { color: severity.color },
              ]}
            >
              {severity.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Title Input */}
      <Text style={styles.label}>Title *</Text>
      <TextInput
        style={styles.input}
        placeholder="Brief description of the incident"
        placeholderTextColor="#64748B"
        value={title}
        onChangeText={setTitle}
        maxLength={100}
      />

      {/* Description Input */}
      <Text style={styles.label}>Detailed Description</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Provide more details about what happened..."
        placeholderTextColor="#64748B"
        value={description}
        onChangeText={setDescription}
        multiline
        numberOfLines={4}
        maxLength={1000}
      />

      {/* Photo Section */}
      <Text style={styles.label}>Photos (Optional)</Text>
      <View style={styles.photoGrid}>
        {photos.map((photo, index) => (
          <View key={index} style={styles.photoContainer}>
            <Image source={{ uri: photo }} style={styles.photo} />
            <TouchableOpacity
              style={styles.removePhotoButton}
              onPress={() => removePhoto(index)}
            >
              <XMarkIcon size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        ))}
        
        {photos.length < 5 && (
          <TouchableOpacity
            style={styles.addPhotoButton}
            onPress={() => setIsCameraOpen(true)}
          >
            <CameraIcon size={32} color="#3B82F6" />
            <Text style={styles.addPhotoText}>Add Photo</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Submit Button */}
      <TouchableOpacity
        style={[
          styles.submitButton,
          (isSubmitting || !selectedType || !selectedSeverity || !title.trim()) && styles.submitButtonDisabled,
        ]}
        onPress={submitIncident}
        disabled={isSubmitting || !selectedType || !selectedSeverity || !title.trim()}
      >
        {isSubmitting ? (
          <Text style={styles.submitButtonText}>Submitting...</Text>
        ) : (
          <>
            <DocumentTextIcon size={20} color="#FFFFFF" />
            <Text style={styles.submitButtonText}>
              {isOnline ? 'Submit Report' : 'Save for Later'}
            </Text>
          </>
        )}
      </TouchableOpacity>

      {/* Offline Notice */}
      {!isOnline && (
        <View style={styles.offlineNotice}>
          <ExclamationTriangleIcon size={20} color="#F59E0B" />
          <Text style={styles.offlineNoticeText}>
            You're offline. This incident will be submitted when you reconnect.
          </Text>
        </View>
      )}

      {/* Camera Modal */}
      <Modal visible={isCameraOpen} animationType="slide" transparent>
        <View style={styles.cameraContainer}>
          <CameraView
            ref={cameraRef}
            style={styles.camera}
            facing="back"
            flash="auto"
          />
          
          <View style={styles.cameraControls}>
            <TouchableOpacity
              style={styles.closeCameraButton}
              onPress={() => setIsCameraOpen(false)}
            >
              <XMarkIcon size={24} color="#FFFFFF" />
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.captureButton}
              onPress={takePhoto}
            >
              <View style={styles.captureButtonInner} />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F8FAFC',
    marginBottom: 8,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  typeButton: {
    width: '31%',
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#334155',
  },
  typeIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  typeLabel: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
  },
  severityContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  severityButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    backgroundColor: '#1E293B',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#334155',
  },
  severityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  severityLabel: {
    fontSize: 13,
    color: '#94A3B8',
  },
  input: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  photoContainer: {
    width: 100,
    height: 100,
    borderRadius: 12,
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  removePhotoButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhotoButton: {
    width: 100,
    height: 100,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#334155',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E293B',
  },
  addPhotoText: {
    fontSize: 11,
    color: '#3B82F6',
    marginTop: 4,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#3B82F6',
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  submitButtonDisabled: {
    backgroundColor: '#334155',
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  offlineNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F59E0B20',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  offlineNoticeText: {
    flex: 1,
    fontSize: 13,
    color: '#F59E0B',
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  camera: {
    flex: 1,
  },
  cameraControls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  closeCameraButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
  },
});
