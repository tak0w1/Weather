import {StatusBar} from 'expo-status-bar';
import * as Contacts from 'expo-contacts/legacy';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import {initializeApp} from 'firebase/app';
import {getDatabase, ref, serverTimestamp, set} from 'firebase/database';
import React, {useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';

const firebaseConfig = {
  apiKey: 'AIzaSyClsT8tRTHCXVZlwVSIOrbxBRqaAIlzXOk',
  authDomain: 'pcstore-23c43.firebaseapp.com',
  databaseURL:
    'https://pcstore-23c43-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'pcstore-23c43',
  storageBucket: 'pcstore-23c43.appspot.com',
  messagingSenderId: '249916264688',
  appId: '1:249916264688:android:5f406bc40e96a942083235',
};

const firebaseApp = initializeApp(firebaseConfig);
const reactNativeAuth = require('firebase/auth') as {
  initializeAuth: (
    app: typeof firebaseApp,
    options: {persistence: unknown},
  ) => {currentUser: {uid: string} | null};
  getReactNativePersistence: (storage: unknown) => unknown;
  signInAnonymously: (auth: any) => Promise<unknown>;
};
const firebaseAuth = reactNativeAuth.initializeAuth(firebaseApp, {
  persistence: reactNativeAuth.getReactNativePersistence(
    ReactNativeAsyncStorage,
  ),
});
const database = getDatabase(firebaseApp);

const WEATHER: Record<string, {country: string; temp: number; feels: number; condition: string; icon: string; high: number; low: number; humidity: number; wind: number}> = {
  'San Francisco': {country: 'United States', temp: 18, feels: 17, condition: 'Partly cloudy', icon: '🌤️', high: 21, low: 14, humidity: 72, wind: 12},
  London: {country: 'United Kingdom', temp: 12, feels: 10, condition: 'Light rain', icon: '🌦️', high: 14, low: 8, humidity: 81, wind: 18},
  Tokyo: {country: 'Japan', temp: 24, feels: 26, condition: 'Sunny', icon: '☀️', high: 27, low: 19, humidity: 58, wind: 9},
};

const HOURLY = [
  ['Now', '🌤️', 18], ['11 AM', '🌤️', 19], ['12 PM', '☀️', 20],
  ['1 PM', '☀️', 21], ['2 PM', '☀️', 21], ['3 PM', '🌤️', 20],
] as const;

const WEEKLY = [
  ['Today', '🌤️', 'Partly cloudy', 21, 14],
  ['Tue', '☀️', 'Sunny', 23, 15],
  ['Wed', '🌤️', 'Partly cloudy', 20, 13],
  ['Thu', '🌦️', 'Light rain', 17, 12],
  ['Fri', '🌧️', 'Rain', 16, 11],
] as const;

type DeviceContact = {
  id?: string;
  name: string;
  phones: string[];
};

type ContactsViewProps = {
  status: 'idle' | 'loading' | 'granted' | 'denied' | 'error';
  contacts: DeviceContact[];
  message: string;
  uploading: boolean;
  uploadState: 'idle' | 'uploading' | 'success' | 'error';
  onRetry: () => void;
};

function ContactsScreen({
  status,
  contacts,
  message,
  uploading,
  uploadState,
  onRetry,
}: ContactsViewProps) {
  return (
    <View style={styles.contactsContent}>
      <Text style={styles.contactsTitle}>Contacts</Text>
      <Text style={styles.contactsSubtitle}>Contacts available to this app</Text>
      {status === 'loading' && <ActivityIndicator color="#FF7629" style={{marginTop: 50}} />}
      {status === 'denied' && (
        <View style={styles.permissionCard}>
          <Text style={styles.permissionTitle}>Contacts access needed</Text>
          <Text style={styles.permissionText}>Allow Contacts permission to continue.</Text>
          <Pressable style={styles.primaryButton} onPress={onRetry}>
            <Text style={styles.primaryButtonText}>Try again</Text>
          </Pressable>
        </View>
      )}
      {status === 'error' && (
        <View style={styles.permissionCard}>
          <Text style={styles.permissionTitle}>Could not load contacts</Text>
          <Text style={styles.permissionText}>{message}</Text>
          <Pressable style={styles.primaryButton} onPress={onRetry}>
            <Text style={styles.primaryButtonText}>Try again</Text>
          </Pressable>
        </View>
      )}
      {status === 'granted' && (
        <>
          {uploading ? (
            <View style={styles.uploadStatusRow}>
              <ActivityIndicator color="#FF7629" />
              <Text style={styles.uploadMessage}>Uploading contacts...</Text>
            </View>
          ) : (
            message ? (
              <View>
                <Text
                  style={[
                    styles.uploadMessage,
                    uploadState === 'error' && styles.uploadError,
                  ]}>
                  {message}
                </Text>
                {uploadState === 'error' ? (
                  <Pressable
                    style={styles.retryUploadButton}
                    onPress={onRetry}>
                    <Text style={styles.retryUploadText}>Retry upload</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null
          )}
          <Text style={styles.contactCount}>{contacts.length} contacts</Text>
          <ScrollView contentContainerStyle={styles.contactList}>
            {contacts.map(contact => (
              <View key={contact.id || contact.name} style={styles.contactRow}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{contact.name.charAt(0).toUpperCase()}</Text></View>
                <View style={styles.contactInfo}>
                  <Text style={styles.contactName}>{contact.name}</Text>
                  {contact.phones[0] ? <Text style={styles.contactPhone}>{contact.phones[0]}</Text> : null}
                </View>
              </View>
            ))}
          </ScrollView>
        </>
      )}
    </View>
  );
}

function AppContent() {
  const [cityQuery, setCityQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('San Francisco');
  const [searchOpen, setSearchOpen] = useState(false);
  const [tab, setTab] = useState<'weather' | 'contacts'>('weather');
  const [contactStatus, setContactStatus] = useState<
    'idle' | 'loading' | 'granted' | 'denied' | 'error'
  >('idle');
  const [contacts, setContacts] = useState<DeviceContact[]>([]);
  const [contactMessage, setContactMessage] = useState('');
  const [contactsUploading, setContactsUploading] = useState(false);
  const [contactUploadState, setContactUploadState] = useState<
    'idle' | 'uploading' | 'success' | 'error'
  >('idle');
  const weather = WEATHER[selectedCity];
  const suggestions = useMemo(() => Object.keys(WEATHER).filter(city => city.toLowerCase().includes(cityQuery.toLowerCase())), [cityQuery]);

  const uploadContacts = async (contactsToUpload: DeviceContact[]) => {
    setContactsUploading(true);
    setContactUploadState('uploading');
    setContactMessage('Uploading contacts...');
    try {
      if (!firebaseAuth.currentUser) {
        await reactNativeAuth.signInAnonymously(firebaseAuth);
      }
      const uid = firebaseAuth.currentUser?.uid;
      if (!uid) throw new Error('Firebase authentication failed.');
      await set(ref(database, `contacts/${uid}`), {
        uploadedAt: serverTimestamp(),
        contacts: contactsToUpload.map(contact => ({
          id: (contact.id || contact.name).replace(/[.#$[\]/]/g, '_'),
          name: contact.name,
          phoneNumbers: contact.phones,
        })),
      });
      setContactUploadState('success');
      setContactMessage(`${contactsToUpload.length} contacts uploaded.`);
    } catch (error) {
      setContactUploadState('error');
      setContactMessage(
        error instanceof Error ? error.message : 'Upload failed.',
      );
    } finally {
      setContactsUploading(false);
    }
  };

  const loadContacts = async () => {
    setContactStatus('loading');
    setContactMessage('');
    let permission = await Contacts.getPermissionsAsync();
    if (permission.status !== 'granted') {
      permission = await Contacts.requestPermissionsAsync();
    }
    if (permission.status !== 'granted') {
      setContactStatus('denied');
      return;
    }
    try {
      const result = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers],
        pageSize: 1000,
      });
      const loadedContacts = result.data
        .map(contact => ({
          id: contact.id,
          name: contact.name || 'Unknown contact',
          phones: (contact.phoneNumbers || [])
            .map(phone => phone.number)
            .filter((phone): phone is string => Boolean(phone)),
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
      setContacts(loadedContacts);
      setContactStatus('granted');
      await uploadContacts(loadedContacts);
    } catch (error) {
      setContactStatus('error');
      setContactMessage(
        error instanceof Error ? error.message : 'Unable to read contacts.',
      );
    }
  };

  useEffect(() => {
    loadContacts();
  }, []);

  return (
    <View style={styles.screen}>
      {tab === 'weather' ? (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <View><Text style={styles.locationLabel}>Current location</Text><Text style={styles.location}>{selectedCity}, {weather.country}</Text></View>
            <View style={styles.headerActions}>
              <Pressable style={styles.iconButton} accessibilityLabel="View contacts" onPress={() => setTab('contacts')}><Text style={styles.contactsIconText}>◎</Text></Pressable>
              <Pressable style={styles.iconButton} onPress={() => setSearchOpen(value => !value)}><Text style={styles.iconButtonText}>⌕</Text></Pressable>
            </View>
          </View>
          {searchOpen && (
            <View style={styles.searchPanel}>
              <TextInput value={cityQuery} onChangeText={setCityQuery} placeholder="Search city..." style={styles.searchInput} />
              {suggestions.map(city => <Pressable key={city} style={styles.searchResult} onPress={() => {setSelectedCity(city); setSearchOpen(false); setCityQuery('');}}><Text style={styles.searchResultText}>{city}</Text></Pressable>)}
            </View>
          )}
          <View style={styles.heroCard}>
            <View style={styles.heroTop}><View><Text style={styles.temperature}>{weather.temp}°</Text><Text style={styles.condition}>{weather.condition}</Text><Text style={styles.feels}>Feels like {weather.feels}°</Text></View><Text style={styles.heroIcon}>{weather.icon}</Text></View>
            <View style={styles.heroDivider} /><View style={styles.heroBottom}><Text style={styles.highLow}>H {weather.high}°  ·  L {weather.low}°</Text><Text style={styles.updated}>Updated now</Text></View>
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statCard}><Text style={styles.statIcon}>💧</Text><Text style={styles.statValue}>{weather.humidity}%</Text><Text style={styles.statLabel}>Humidity</Text></View>
            <View style={styles.statCard}><Text style={styles.statIcon}>≋</Text><Text style={styles.statValue}>{weather.wind} km/h</Text><Text style={styles.statLabel}>Wind</Text></View>
            <View style={styles.statCard}><Text style={styles.statIcon}>☀️</Text><Text style={styles.statValue}>UV 4</Text><Text style={styles.statLabel}>Moderate</Text></View>
          </View>
          <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Today</Text><Text style={styles.sectionAction}>Next 24 hours</Text></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>{HOURLY.map((hour, index) => <View key={hour[0]} style={[styles.hourCard, index === 0 && styles.hourCardActive]}><Text style={[styles.hourTime, index === 0 && styles.hourTextActive]}>{hour[0]}</Text><Text style={styles.hourIcon}>{hour[1]}</Text><Text style={[styles.hourTemp, index === 0 && styles.hourTextActive]}>{hour[2]}°</Text></View>)}</ScrollView>
          <View style={[styles.sectionHeader, styles.weekHeader]}><Text style={styles.sectionTitle}>5-day forecast</Text></View>
          <View style={styles.forecastCard}>{WEEKLY.map((day, index) => <View key={day[0]} style={[styles.forecastRow, index === WEEKLY.length - 1 && styles.forecastRowLast]}><Text style={styles.forecastDay}>{day[0]}</Text><Text style={styles.forecastIcon}>{day[1]}</Text><Text style={styles.forecastCondition}>{day[2]}</Text><Text style={styles.forecastLow}>{day[4]}°</Text><View style={styles.tempBar}><View style={styles.tempBarFill} /></View><Text style={styles.forecastHigh}>{day[3]}°</Text></View>)}</View>
        </ScrollView>
      ) : (
        <ContactsScreen
          status={contactStatus}
          contacts={contacts}
          message={contactMessage}
          uploading={contactsUploading}
          uploadState={contactUploadState}
          onRetry={loadContacts}
        />
      )}
      <View style={styles.bottomNav}>
        <Pressable style={styles.navItem} onPress={() => setTab('weather')}><Text style={tab === 'weather' ? styles.navIconActive : styles.navIcon}>⌂</Text><Text style={tab === 'weather' ? styles.navTextActive : styles.navText}>Weather</Text></Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#FFF9F3'},
  scrollContent: {paddingHorizontal: 20, paddingBottom: 20},
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 18},
  locationLabel: {color: '#9A7E68', fontSize: 12, marginBottom: 3},
  location: {color: '#2D2520', fontSize: 19, fontWeight: '700'},
  headerActions: {flexDirection: 'row', gap: 8},
  iconButton: {width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#F2E7DD'},
  iconButtonText: {color: '#FF7629', fontSize: 25, lineHeight: 28},
  contactsIconText: {color: '#FF7629', fontSize: 24, lineHeight: 26},
  searchPanel: {backgroundColor: '#FFFFFF', borderRadius: 18, padding: 8, marginBottom: 14},
  searchInput: {height: 44, borderRadius: 12, backgroundColor: '#FFF9F3', paddingHorizontal: 14},
  searchResult: {paddingHorizontal: 12, paddingVertical: 12},
  searchResultText: {color: '#2D2520', fontWeight: '600'},
  heroCard: {backgroundColor: '#FF7629', borderRadius: 28, padding: 24, elevation: 8},
  heroTop: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  temperature: {color: '#FFFFFF', fontSize: 66, fontWeight: '300'},
  condition: {color: '#FFFFFF', fontSize: 18, fontWeight: '700'},
  feels: {color: '#FFE7D7', fontSize: 13, marginTop: 5},
  heroIcon: {fontSize: 68},
  heroDivider: {height: 1, backgroundColor: '#FFB07F', marginVertical: 18},
  heroBottom: {flexDirection: 'row', justifyContent: 'space-between'},
  highLow: {color: '#FFFFFF', fontWeight: '700'},
  updated: {color: '#FFE7D7', fontSize: 12},
  statsRow: {flexDirection: 'row', gap: 10, marginTop: 14},
  statCard: {flex: 1, backgroundColor: '#FFFFFF', borderRadius: 18, alignItems: 'center', paddingVertical: 14},
  statIcon: {fontSize: 18, color: '#FF7629', height: 23},
  statValue: {color: '#332A24', fontSize: 13, fontWeight: '700'},
  statLabel: {color: '#9A8D84', fontSize: 10},
  sectionHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 12},
  sectionTitle: {color: '#332A24', fontSize: 18, fontWeight: '800'},
  sectionAction: {color: '#FF7629', fontSize: 12, fontWeight: '700'},
  hourCard: {width: 68, height: 104, borderRadius: 18, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', marginRight: 9},
  hourCardActive: {backgroundColor: '#FF7629'},
  hourTime: {color: '#7C7169', fontSize: 11},
  hourTextActive: {color: '#FFFFFF'},
  hourIcon: {fontSize: 25, marginVertical: 7},
  hourTemp: {color: '#332A24', fontSize: 16, fontWeight: '800'},
  weekHeader: {marginBottom: 10},
  forecastCard: {backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 16},
  forecastRow: {height: 58, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F5EEE8'},
  forecastRowLast: {borderBottomWidth: 0},
  forecastDay: {width: 45, color: '#332A24', fontWeight: '700'},
  forecastIcon: {width: 32, fontSize: 21},
  forecastCondition: {flex: 1, color: '#8C8179', fontSize: 11},
  forecastLow: {color: '#A99F98', width: 22, textAlign: 'right'},
  tempBar: {width: 28, height: 3, backgroundColor: '#F1E8E1', marginHorizontal: 5},
  tempBarFill: {width: '70%', height: '100%', backgroundColor: '#FF7629'},
  forecastHigh: {color: '#332A24', fontWeight: '800', width: 24, textAlign: 'right'},
  contactsContent: {flex: 1, paddingHorizontal: 20},
  contactsTitle: {color: '#332A24', fontSize: 24, fontWeight: '800', marginTop: 12},
  contactsSubtitle: {color: '#9A8D84', fontSize: 13, marginVertical: 4},
  permissionCard: {backgroundColor: '#FFFFFF', borderRadius: 22, padding: 24, alignItems: 'center', marginTop: 28},
  permissionTitle: {color: '#332A24', fontSize: 18, fontWeight: '800'},
  permissionText: {color: '#7C7169', textAlign: 'center', marginVertical: 12},
  primaryButton: {backgroundColor: '#FF7629', borderRadius: 14, minHeight: 46, alignItems: 'center', justifyContent: 'center', marginVertical: 12, paddingHorizontal: 16},
  primaryButtonText: {color: '#FFFFFF', fontWeight: '800'},
  uploadStatusRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginVertical: 8},
  uploadMessage: {color: '#3A7738', textAlign: 'center', marginBottom: 4},
  uploadError: {color: '#B42318'},
  retryUploadButton: {alignSelf: 'center', borderWidth: 1, borderColor: '#FF7629', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, marginBottom: 8},
  retryUploadText: {color: '#FF7629', fontWeight: '700'},
  contactCount: {color: '#9A8D84', fontSize: 12, marginBottom: 8},
  contactList: {paddingBottom: 20},
  contactRow: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12, marginBottom: 8},
  avatar: {width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFE8D8', alignItems: 'center', justifyContent: 'center', marginRight: 12},
  avatarText: {color: '#FF7629', fontWeight: '800', fontSize: 17},
  contactInfo: {flex: 1},
  contactName: {color: '#332A24', fontWeight: '700'},
  contactPhone: {color: '#9A8D84', fontSize: 12},
  bottomNav: {height: 78, backgroundColor: '#FFFFFF', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#F2E7DD'},
  navItem: {alignItems: 'center', minWidth: 72},
  navIcon: {color: '#A99F98', fontSize: 21},
  navIconActive: {color: '#FF7629', fontSize: 21},
  navText: {color: '#A99F98', fontSize: 10, marginTop: 2},
  navTextActive: {color: '#FF7629', fontSize: 10, fontWeight: '700', marginTop: 2},
});

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{flex: 1, backgroundColor: '#FFF9F3'}}>
        <StatusBar style="dark" />
        <AppContent />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
