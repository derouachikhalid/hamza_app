import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import NetInfo from '@react-native-community/netinfo';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Image,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';

// 👇 Your ESP8266 IP here
const WS_URL = 'ws://172.20.10.14:8080';

// 👇 Local login credentials (you can change these)
const LOGIN_USERNAME = 'Salim bensaltana';
const LOGIN_PASSWORD = 'hemolab1995';

type RemoteStates = {
  s1: boolean;
  s2: boolean;
  s3: boolean;
  s4: boolean;
};

type ConnectionStatus =
  | 'no-wifi'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'error';

interface WsStateUpdate {
  type: 'STATE_UPDATE';
  states: RemoteStates;
}

interface WsCommand {
  type: 'COMMAND';
  value: boolean;
}

type IncomingMessage = WsStateUpdate;

export default function HomeScreen() {
  // ---- LOGIN STATE ----
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // ---- APP STATE (page 2) ----
  const [remoteStates, setRemoteStates] = useState<RemoteStates>({
    s1: false,
    s2: false,
    s3: false,
    s4: false,
  });

  const [commandValue, setCommandValue] = useState<boolean>(false);

  const [isWifi, setIsWifi] = useState<boolean>(false);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('disconnected');

  const wsRef = useRef<WebSocket | null>(null);

  // --- Wi-Fi detection ---
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      const wifi =
        state.type === 'wifi' &&
        state.isConnected === true;
      setIsWifi(wifi);
    });

    return unsubscribe;
  }, []);

  // --- WebSocket Auto-Reconnect (only when logged in) ---
  useEffect(() => {
    let shouldReconnect = true;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

    // If not logged in, ensure WS is closed and don't connect
    if (!isLoggedIn) {
      setConnectionStatus('disconnected');
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    const connect = () => {
      if (!isWifi || !shouldReconnect) {
        setConnectionStatus(isWifi ? 'disconnected' : 'no-wifi');
        return;
      }

      console.log('WS: connecting to', WS_URL);
      setConnectionStatus('connecting');

      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('WS: OPEN');
        setConnectionStatus('connected');
        ws.send(
          JSON.stringify({ type: 'HELLO', message: 'Expo client connected' }),
        );
      };

      ws.onmessage = event => {
        console.log('WS: MESSAGE', event.data);
        try {
          const data: IncomingMessage = JSON.parse(event.data);
          if (data.type === 'STATE_UPDATE') {
            setRemoteStates(prev => ({ ...prev, ...data.states }));
          }
        } catch (err) {
          console.warn('Invalid WS message:', err);
        }
      };

      ws.onerror = err => {
        console.log('WS ERROR:', err);
        setConnectionStatus('error');
      };

      ws.onclose = () => {
        console.log('WS CLOSE');
        wsRef.current = null;
        setConnectionStatus(isWifi ? 'disconnected' : 'no-wifi');

        if (shouldReconnect && isWifi) {
          console.log('WS: scheduling reconnect...');
          reconnectTimeout = setTimeout(connect, 3000);
        }
      };
    };

    if (isWifi) {
      connect();
    } else {
      setConnectionStatus('no-wifi');
    }

    return () => {
      shouldReconnect = false;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [isWifi, isLoggedIn]);

  // --- Send Command ---
  const handleSendCommand = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      Alert.alert('Not connected', 'WebSocket not ready');
      return;
    }
    

    const newValue = !commandValue;
    console.log(newValue)
    setCommandValue(newValue)
    const payload: WsCommand = { type: 'COMMAND', value: newValue };

    wsRef.current.send(JSON.stringify(payload));
    console.log('Sent command:', payload);

    setCommandValue(newValue);
  };

  // --- Handle Login ---
  const handleLogin = () => {
    if (username === LOGIN_USERNAME && password === LOGIN_PASSWORD) {
      setIsLoggedIn(true);
      setLoginError(null);
    } else {
      setLoginError('Invalid username or password');
    }
  };

  // ---- LED renderer for states ----
  const renderLed = (label: string, value: boolean) => (
    <View style={styles.ledWrapper} key={label}>
      <View
        style={[
          styles.led,
          value ? styles.ledOn : styles.ledOff,
        ]}
      />
      <ThemedText style={styles.ledLabel}>{label}</ThemedText>
    </View>
  );

  // ---- PAGE 1: LOGIN SCREEN ----
  if (!isLoggedIn) {
    return (
      <View style={styles.loginContainer}>
        <Text style={styles.loginTitle}>AUTHENTIFICATION</Text>

        <TextInput
          style={styles.input}
          placeholder="Username"
          placeholderTextColor="#BBDEFB"
          value={username}
          onChangeText={setUsername}
        />

        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#BBDEFB"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <View style={styles.loginButtonWrapper}>
          <Button title="SE CONNECETER" onPress={handleLogin} color="#00b3ffff" />
        </View>

        {loginError && <Text style={styles.loginError}>{loginError}</Text>}
      </View>
    );
  }

  // ---- PAGE 2: 2 BLUE BLOCKS (STATES + COMMAND) ----
  return (
    
    <ThemedView style={styles.page2Container}>
      {/* top bar like the example */}
      
      <View >
        <Image
          source={require('@/assets/images/hemolab-logo.png')} // <-- PUT YOUR LOGO HERE
          style={styles.logo}
        />
      </View>

      {/* connection info */}
      <View style={styles.connectionInfo}>
        <ThemedText style={styles.connectionText}>
          Wi-Fi: {isWifi ? 'ON' : 'OFF'} | WS: {connectionStatus}
        </ThemedText>
      </View>

      {/* two big tiles */}
      <View style={styles.tileContainer}>
        {/* STATES BLOCK */}
        <View style={styles.tile}>
          {/* Place your own STATES image here if you want */}
          {/* <Image
            source={require('@/assets/images/your-states-icon.png')}
            style={styles.tileImage}
          /> */}
          <ThemedText style={styles.tileTitle}>LES ETATS :</ThemedText>

          <View style={styles.ledRow}>
            {renderLed('POMPE', remoteStates.s1)}
            {renderLed('VANNE1', remoteStates.s2)}
            {renderLed('VANNE2', remoteStates.s3)}
            {renderLed('PURGE', remoteStates.s4)}
          </View>
        </View>

        {/* COMMAND BLOCK */}
        <View style={styles.tile}>
          {/* Place your own COMMAND image here if you want */}
          {/* <Image
            source={require('@/assets/images/your-command-icon.png')}
            style={styles.tileImage}
          /> */}
          <ThemedText style={styles.tileTitle}>LES COMMANDES :</ThemedText>
          <ThemedText style={styles.tileSubtitle}>
            {renderLed('DEMMARAGE CENTRALE', commandValue)}
          </ThemedText>
          <View style={styles.commandButtonWrapper}>
            <Button title="Toggle & Send" onPress={handleSendCommand} />
          </View>
        </View>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  // ---- LOGIN PAGE STYLES ----
  loginContainer: {
    flex: 1,
    backgroundColor: '#1565C0', // blue
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  loginTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '600',
    marginBottom: 24,
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#BBDEFB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#FFFFFF',
    marginBottom: 12,
  },
  loginButtonWrapper: {
    width: '100%',
    marginTop: 8,
    marginBottom: 8,
    borderRadius: 8,
    overflow: 'hidden',
  },
  loginError: {
    color: '#FFCDD2',
    marginTop: 8,
  },

  // ---- PAGE 2 STYLES ----
  page2Container: {
    flex: 1,
    backgroundColor: '#ffffffff',
  },
  topBar: {
    height: 70,
    backgroundColor: '#0077c8',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 20,
  },
  topBarTitle: {
    color: '#ffffff',
    backgroundImage : require('@/assets/images/partial-react-logo.png')
  },
  connectionInfo: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  connectionText: {
    fontSize: 12,
  },
  tileContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 16,
    justifyContent: 'center',
  },
  tile: {
    backgroundColor: '#0077c8',
    borderRadius: 8,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 140,
    marginBottom: 16,
  },
    logo: {
    margin : "auto",
  },
  tileImage: {
    width: 60,
    height: 60,
    marginBottom: 12,
    resizeMode: 'contain',
  },
  tileTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  tileSubtitle: {
    color: '#ffffffff',
    fontSize: 14,
    textAlign: 'center',
  },
  commandButtonWrapper: {
    marginTop: 12,
    width: '100%',
  },

  // ---- LED styles ----
  ledRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginTop: 12,
    width: '100%',
  },
  ledWrapper: {
    alignItems: 'center',
  },
  led: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginBottom: 4,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  ledOn: {
    backgroundColor: '#4CAF50', // green
  },
  ledOff: {
    backgroundColor: '#ffffffff', // grey
  },
  ledLabel: {
    color: '#ffffff',
    fontSize: 12,
  },
});
