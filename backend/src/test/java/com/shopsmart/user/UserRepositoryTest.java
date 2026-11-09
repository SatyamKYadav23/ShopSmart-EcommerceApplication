package com.shopsmart.user;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional
class UserRepositoryTest {

    @Autowired
    private UserRepository userRepository;

    @Test
    @DisplayName("Save and find user by email")
    void saveAndFindByEmail() {
        User user = User.builder()
                .name("Alice Smith")
                .email("alice.smith@example.com")
                .passwordHash("$2a$10$encryptedpasswordhash")
                .role(Role.CUSTOMER)
                .build();

        User saved = userRepository.save(user);

        assertThat(saved.getId()).isNotNull();
        assertThat(saved.getCreatedAt()).isNotNull();

        Optional<User> found = userRepository.findByEmail("alice.smith@example.com");
        assertThat(found).isPresent();
        assertThat(found.get().getName()).isEqualTo("Alice Smith");
        assertThat(found.get().getRole()).isEqualTo(Role.CUSTOMER);
        assertThat(found.get().getPasswordHash()).isEqualTo("$2a$10$encryptedpasswordhash");
    }

    @Test
    @DisplayName("existsByEmail returns true for existing email, false otherwise")
    void existsByEmail() {
        assertThat(userRepository.existsByEmail("bob.jones@example.com")).isFalse();

        User user = User.builder()
                .name("Bob Jones")
                .email("bob.jones@example.com")
                .passwordHash("$2a$10$encryptedpasswordhash")
                .role(Role.ADMIN)
                .build();
        userRepository.save(user);

        assertThat(userRepository.existsByEmail("bob.jones@example.com")).isTrue();
        assertThat(userRepository.existsByEmail("unknown@example.com")).isFalse();
    }

    @Test
    @DisplayName("Duplicate email violates unique constraint and throws DataIntegrityViolationException")
    void duplicateEmailViolatesUniqueConstraint() {
        User user1 = User.builder()
                .name("Charlie One")
                .email("charlie.dup@example.com")
                .passwordHash("hash1")
                .role(Role.CUSTOMER)
                .build();
        userRepository.saveAndFlush(user1);

        User user2 = User.builder()
                .name("Charlie Two")
                .email("charlie.dup@example.com")
                .passwordHash("hash2")
                .role(Role.CUSTOMER)
                .build();

        assertThatThrownBy(() -> userRepository.saveAndFlush(user2))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
