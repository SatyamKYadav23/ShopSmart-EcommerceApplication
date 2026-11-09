package com.shopsmart.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopsmart.security.JwtService;
import com.shopsmart.user.Role;
import com.shopsmart.user.User;
import com.shopsmart.user.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AuthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Test
    @DisplayName("Register success returns 201 with token and user, and JSON contains no password or hash field")
    void registerSuccess_returns201WithTokenAndUserAndNoPassword() throws Exception {
        RegisterRequest req = new RegisterRequest("Jane Doe", "jane.doe@example.com", "Password@123");

        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.user.id").isNumber())
                .andExpect(jsonPath("$.user.name").value("Jane Doe"))
                .andExpect(jsonPath("$.user.email").value("jane.doe@example.com"))
                .andExpect(jsonPath("$.user.role").value("CUSTOMER"))
                .andExpect(jsonPath("$.user.password").doesNotExist())
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andReturn();

        JsonNode rootNode = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(rootNode.has("password")).isFalse();
        assertThat(rootNode.has("passwordHash")).isFalse();
        assertThat(rootNode.get("user").has("password")).isFalse();
        assertThat(rootNode.get("user").has("passwordHash")).isFalse();
    }

    @Test
    @DisplayName("Register with body containing role:ADMIN still creates a CUSTOMER")
    void registerWithRoleAdmin_stillCreatesCustomer() throws Exception {
        String body = """
                {
                    "name": "Attacker",
                    "email": "attacker@example.com",
                    "password": "Password@123",
                    "role": "ADMIN"
                }
                """;

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("CUSTOMER"));

        User user = userRepository.findByEmail("attacker@example.com").orElseThrow();
        assertThat(user.getRole()).isEqualTo(Role.CUSTOMER);
    }

    @Test
    @DisplayName("Duplicate email returns 409 and different-case duplicate also returns 409")
    void duplicateEmail_returns409() throws Exception {
        RegisterRequest req1 = new RegisterRequest("User One", "case.test@example.com", "Password@123");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req1)))
                .andExpect(status().isCreated());

        // Exact duplicate
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req1)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"))
                .andExpect(jsonPath("$.message").value("Email already registered"));

        // Different-case duplicate
        RegisterRequest reqCase = new RegisterRequest("User Upper", "CASE.TEST@EXAMPLE.COM", "Password@123");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reqCase)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"))
                .andExpect(jsonPath("$.message").value("Email already registered"));
    }

    @Test
    @DisplayName("Invalid email returns 400 with fieldErrors; password shorter than 8 returns 400")
    void invalidInput_returns400WithFieldErrors() throws Exception {
        // Invalid email
        String invalidEmailJson = """
                {
                    "name": "Valid Name",
                    "email": "not-an-email",
                    "password": "Password@123"
                }
                """;
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidEmailJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Validation failed"))
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("email")));

        // Password shorter than 8
        String shortPasswordJson = """
                {
                    "name": "Valid Name",
                    "email": "valid@example.com",
                    "password": "short"
                }
                """;
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(shortPasswordJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Validation failed"))
                .andExpect(jsonPath("$.fieldErrors[*].field", hasItem("password")));
    }

    @Test
    @DisplayName("Stored password_hash starts with $2 (BCrypt) and is not the plain password")
    void storedPasswordHash_isBcryptEncoded() throws Exception {
        RegisterRequest req = new RegisterRequest("Bcrypt User", "bcrypt.user@example.com", "PlainPass123");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated());

        User saved = userRepository.findByEmail("bcrypt.user@example.com").orElseThrow();
        assertThat(saved.getPasswordHash()).startsWith("$2");
        assertThat(saved.getPasswordHash()).isNotEqualTo("PlainPass123");
        assertThat(passwordEncoder.matches("PlainPass123", saved.getPasswordHash())).isTrue();
    }

    @Test
    @DisplayName("Login success returns token; wrong password and unknown email both return 401 with IDENTICAL message")
    void loginSuccessAndFailureIdenticalMessage() throws Exception {
        RegisterRequest registerReq = new RegisterRequest("Login User", "login.user@example.com", "ValidPass@123");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated());

        // Login success
        LoginRequest validLogin = new LoginRequest("login.user@example.com", "ValidPass@123");
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validLogin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.user.email").value("login.user@example.com"));

        // Wrong password
        LoginRequest wrongPw = new LoginRequest("login.user@example.com", "WrongPassword!");
        MvcResult wrongPwResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(wrongPw)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.message").value("Invalid email or password"))
                .andReturn();

        // Unknown email
        LoginRequest unknownEmail = new LoginRequest("nonexistent.user@example.com", "ValidPass@123");
        MvcResult unknownEmailResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(unknownEmail)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.message").value("Invalid email or password"))
                .andReturn();

        JsonNode wrongPwJson = objectMapper.readTree(wrongPwResult.getResponse().getContentAsString());
        JsonNode unknownEmailJson = objectMapper.readTree(unknownEmailResult.getResponse().getContentAsString());
        assertThat(wrongPwJson.get("message").asText()).isEqualTo("Invalid email or password");
        assertThat(unknownEmailJson.get("message").asText()).isEqualTo(wrongPwJson.get("message").asText());
    }

    @Test
    @DisplayName("GET /api/auth/me: with token returns that user; without token returns 401")
    void getMe_withAndWithoutToken() throws Exception {
        RegisterRequest registerReq = new RegisterRequest("Me User", "me.user@example.com", "ValidPass@123");
        MvcResult regResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode regJson = objectMapper.readTree(regResult.getResponse().getContentAsString());
        String token = regJson.get("token").asText();
        long userId = regJson.get("user").get("id").asLong();

        // GET /api/auth/me with token -> 200
        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(userId))
                .andExpect(jsonPath("$.name").value("Me User"))
                .andExpect(jsonPath("$.email").value("me.user@example.com"))
                .andExpect(jsonPath("$.role").value("CUSTOMER"));

        // GET /api/auth/me without token -> 401
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"));
    }

    @Test
    @DisplayName("CUSTOMER token on GET /api/admin/stats returns 403, ADMIN token on it returns 404")
    void adminStats_customerReturns403_adminReturns404() throws Exception {
        String customerToken = jwtService.generateToken(999L, "customer@example.com", Role.CUSTOMER);
        mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.message").value("Access denied"));

        String adminToken = jwtService.generateToken(998L, "admin@example.com", Role.ADMIN);
        mockMvc.perform(get("/api/admin/stats")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"));
    }
}
